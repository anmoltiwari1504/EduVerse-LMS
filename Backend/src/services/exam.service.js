const crypto = require("crypto");
const Exam = require("../models/exam.model");
const Question = require("../models/question.model");
const QuestionBank = require("../models/questionBank.model");
const ExamAttempt = require("../models/examAttempt.model");
const EnrolledUser = require("../models/enrolledUser.model");
const Course = require("../models/course.model");
const AppError = require("../utils/AppError");
const { assertId } = require("../utils/helpers");

const ENROLLED = ["active", "completed"];
const FINISHED = ["submitted", "expired"];

// ---- ownership (always checked on the backend, never trusted from the client) ----
exports.findOwnedExam = async (instructorId, examId) => {
  assertId(examId, "examination id");
  const exam = await Exam.findOne({ _id: examId, instructorId });
  if (!exam) throw new AppError("Examination not found", 404);
  return exam;
};

exports.findOwnedBank = async (instructorId, bankId) => {
  assertId(bankId, "question bank id");
  const bank = await QuestionBank.findOne({ _id: bankId, instructorId });
  if (!bank) throw new AppError("Question bank not found", 404);
  return bank;
};

exports.findOwnedQuestion = async (instructorId, questionId) => {
  assertId(questionId, "question id");
  const q = await Question.findOne({ _id: questionId, instructorId });
  if (!q) throw new AppError("Question not found", 404);
  return q;
};

exports.findOwnedCourseForExam = async (instructorId, courseId) => {
  assertId(courseId, "course id");
  const course = await Course.findOne({ _id: courseId, instructorId });
  if (!course) throw new AppError("Course not found", 404);
  return course;
};

// ---- enrollment ----
exports.assertEnrolled = async (studentId, courseId) => {
  const e = await EnrolledUser.findOne({ userId: studentId, courseId, status: { $in: ENROLLED } }).lean();
  if (!e) throw new AppError("You are not enrolled in this course", 403);
  return e;
};

// ---- randomness ----
exports.shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ---- exam window ----
exports.windowOf = (exam, now = new Date()) => {
  if (now < exam.startsAt) return "upcoming";
  if (now > exam.endsAt) return "closed";
  return "open";
};

// ---- building an attempt ----
// Picks the questions for a new attempt. Fixed exams use their list in order; random exams draw from the banks.
exports.pickQuestions = async (exam) => {
  const base = { instructorId: exam.instructorId, isActive: true };
  if (exam.selection.mode === "fixed") {
    const ids = exam.selection.questionIds.map(String);
    const found = await Question.find({ ...base, _id: { $in: ids } }).lean();
    const byId = new Map(found.map((q) => [String(q._id), q]));
    if (byId.size !== new Set(ids).size) {
      throw new AppError("Some questions in this examination are no longer available. Ask your instructor to update it.", 409);
    }
    return ids.map((id) => byId.get(id));
  }

  const filter = { ...base, bankId: { $in: exam.selection.bankIds } };
  if (exam.selection.difficulty !== "any") filter.difficulty = exam.selection.difficulty;
  if (exam.selection.topic) filter.topic = exam.selection.topic;
  const pool = await Question.find(filter).lean();
  if (pool.length < exam.selection.count) {
    throw new AppError("There are not enough questions in the question banks for this examination", 409);
  }
  return exports.shuffle(pool).slice(0, exam.selection.count);
};

// Copies a question into the attempt, with its options in the order the student will see them.
exports.snapshotQuestion = (question, exam) => {
  const options = question.options.map((o) => ({ _id: o._id, text: o.text, isCorrect: !!o.isCorrect }));
  const order = options.map((o) => o._id);
  return {
    questionId: question._id,
    prompt: question.prompt,
    description: question.description || "",
    explanation: question.explanation || "",
    type: question.type,
    marks: question.marks,
    options,
    displayOrder: exam.randomizeOptions ? exports.shuffle(order) : order
  };
};

// ---- scoring (backend only) ----
// Each question's marks are scaled so that all questions in the attempt add up to the exam's total marks.
// Single-answer: correct only when the one chosen option is the correct one.
// Multiple-answer: full marks only when the chosen options match the correct set exactly (no partial credit).
// A wrong answer costs the negative penalty when negative marking is on; an unanswered question costs nothing.
// The final score is never below zero.
exports.evaluate = (attempt) => {
  const totalMarks = attempt.totalMarks;
  const sumMarks = attempt.questions.reduce((s, q) => s + q.marks, 0) || 1;
  const penalty = attempt.negativePenalty || 0;
  const answerBy = new Map((attempt.answers || []).map((a) => [String(a.questionId), a]));

  let raw = 0;
  let correct = 0;
  let wrong = 0;
  let unanswered = 0;
  const results = attempt.questions.map((q) => {
    const weight = (q.marks * totalMarks) / sumMarks;
    const answer = answerBy.get(String(q.questionId));
    const selected = new Set((answer?.optionIds || []).map(String));
    if (selected.size === 0) {
      unanswered += 1;
      return { questionId: q.questionId, outcome: "unanswered", awarded: 0 };
    }
    const correctSet = new Set(q.options.filter((o) => o.isCorrect).map((o) => String(o._id)));
    const isRight = q.type === "single"
      ? selected.size === 1 && correctSet.has([...selected][0])
      : selected.size === correctSet.size && [...selected].every((id) => correctSet.has(id));
    if (isRight) {
      correct += 1;
      raw += weight;
      return { questionId: q.questionId, outcome: "correct", awarded: round2(weight) };
    }
    wrong += 1;
    const awarded = penalty > 0 ? -penalty : 0;
    raw += awarded;
    return { questionId: q.questionId, outcome: "wrong", awarded };
  });

  const score = round2(Math.max(0, raw));
  return {
    results,
    score,
    percentage: totalMarks ? round2((score / totalMarks) * 100) : 0,
    passed: score >= attempt.passingMarks,
    correctCount: correct,
    wrongCount: wrong,
    unansweredCount: unanswered
  };
};

const round2 = (n) => Math.round(n * 100) / 100;
exports.round2 = round2;

// Locks an attempt for finishing and scores it. Returns the finished attempt, or null when another request already
// finished it. The lock is an atomic update, so duplicate submits cannot both score the attempt.
exports.finishAttempt = async (attemptId, { studentId = null, now = new Date() } = {}) => {
  const staleBefore = new Date(now.getTime() - 60 * 1000);
  const filter = {
    _id: attemptId,
    ...(studentId ? { studentId } : {}),
    $or: [{ status: "in_progress" }, { status: "submitting", updatedAt: { $lt: staleBefore } }]
  };
  const locked = await ExamAttempt.findOneAndUpdate(filter, { $set: { status: "submitting" } }, { new: true });
  if (!locked) return null;
  // past the deadline: the answers saved so far are still scored, and the attempt is marked expired
  const late = now > locked.deadlineAt;
  const scored = exports.evaluate(locked);
  const timeTaken = Math.min(
    Math.max(0, Math.round((Math.min(now, locked.deadlineAt) - locked.startedAt) / 1000)),
    Math.round((locked.deadlineAt - locked.startedAt) / 1000)
  );
  await ExamAttempt.updateOne({ _id: locked._id }, {
    $set: {
      status: late ? "expired" : "submitted",
      submittedAt: now,
      timeTakenSeconds: timeTaken,
      score: scored.score,
      percentage: scored.percentage,
      passed: scored.passed,
      correctCount: scored.correctCount,
      wrongCount: scored.wrongCount,
      unansweredCount: scored.unansweredCount,
      results: scored.results
    }
  });
  return ExamAttempt.findOne({ _id: locked._id });
};

exports.isFinished = (attempt) => FINISHED.includes(attempt.status);

// ---- student views (never include the answer key before the result is released) ----
exports.answersReleased = (exam, attempt, now = new Date()) => {
  if (!exports.isFinished(attempt)) return false;
  if (exam.showCorrectAnswers === "never") return false;
  if (exam.showCorrectAnswers === "after_end") return now >= exam.endsAt;
  return true;
};

exports.inProgressView = (attempt, now = new Date()) => {
  const sumMarks = attempt.questions.reduce((s, q) => s + q.marks, 0) || 1;
  const answerBy = new Map((attempt.answers || []).map((a) => [String(a.questionId), a]));
  return {
    attempt: {
      id: attempt._id,
      examId: attempt.examId,
      examTitle: attempt.examTitle,
      attemptNumber: attempt.attemptNumber,
      status: attempt.status,
      startedAt: attempt.startedAt,
      deadlineAt: attempt.deadlineAt,
      serverNow: now,
      totalQuestions: attempt.questions.length,
      totalMarks: attempt.totalMarks
    },
    questions: attempt.questions.map((q) => {
      const byId = new Map(q.options.map((o) => [String(o._id), o]));
      return {
        id: q.questionId,
        prompt: q.prompt,
        description: q.description,
        type: q.type,
        marks: round2((q.marks * attempt.totalMarks) / sumMarks),
        options: q.displayOrder.map((id) => ({ id, text: byId.get(String(id))?.text || "" }))
      };
    }),
    answers: attempt.questions.map((q) => {
      const a = answerBy.get(String(q.questionId));
      return {
        questionId: q.questionId,
        optionIds: a ? a.optionIds : [],
        markedForReview: !!(a && a.markedForReview)
      };
    })
  };
};

// Result view after an attempt is finished. Scores and the answer key follow the instructor's settings.
exports.resultView = (exam, attempt, now = new Date()) => {
  const sumMarks = attempt.questions.reduce((s, q) => s + q.marks, 0) || 1;
  const showScore = exam.showScore;
  const released = exports.answersReleased(exam, attempt, now);
  const resultBy = new Map((attempt.results || []).map((r) => [String(r.questionId), r]));
  const answerBy = new Map((attempt.answers || []).map((a) => [String(a.questionId), a]));

  const summary = {
    id: attempt._id,
    examId: attempt.examId,
    examTitle: attempt.examTitle,
    attemptNumber: attempt.attemptNumber,
    status: attempt.status,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,
    timeTakenSeconds: attempt.timeTakenSeconds,
    totalMarks: attempt.totalMarks,
    scoreVisible: showScore,
    answersVisible: released
  };
  if (showScore) {
    Object.assign(summary, {
      passingMarks: attempt.passingMarks,
      score: attempt.score,
      percentage: attempt.percentage,
      passed: attempt.passed,
      correctCount: attempt.correctCount,
      wrongCount: attempt.wrongCount,
      unansweredCount: attempt.unansweredCount
    });
  }

  const review = released
    ? attempt.questions.map((q) => {
      const a = answerBy.get(String(q.questionId));
      const r = resultBy.get(String(q.questionId));
      const selected = new Set((a?.optionIds || []).map(String));
      return {
        id: q.questionId,
        prompt: q.prompt,
        description: q.description,
        type: q.type,
        marks: round2((q.marks * attempt.totalMarks) / sumMarks),
        options: q.options.map((o) => ({
          id: o._id,
          text: o.text,
          isCorrect: o.isCorrect,
          selected: selected.has(String(o._id))
        })),
        ...(showScore ? { outcome: r?.outcome || "unanswered", awarded: r?.awarded ?? 0 } : {}),
        ...(exam.showExplanations ? { explanation: q.explanation } : {})
      };
    })
    : null;

  return { attempt: summary, review };
};

// The student's view of an exam's details, without anything that reveals answers.
exports.publicExamView = (exam) => ({
  id: exam._id,
  courseId: exam.courseId,
  sectionName: exam.sectionName,
  title: exam.title,
  instructions: exam.instructions,
  durationMinutes: exam.durationMinutes,
  totalMarks: exam.totalMarks,
  passingMarks: exam.passingMarks,
  maxAttempts: exam.maxAttempts,
  startsAt: exam.startsAt,
  endsAt: exam.endsAt,
  negativeMarking: { enabled: !!exam.negativeMarking?.enabled, penalty: exam.negativeMarking?.penalty || 0 },
  randomizeQuestions: exam.randomizeQuestions,
  randomizeOptions: exam.randomizeOptions,
  questionCount: exam.selection.mode === "fixed" ? exam.selection.questionIds.length : exam.selection.count,
  showScore: exam.showScore,
  showCorrectAnswers: exam.showCorrectAnswers,
  showExplanations: exam.showExplanations
});

exports.isMongoDuplicate = (err) => !!err && (err.code === 11000 || err.code === 11001);
