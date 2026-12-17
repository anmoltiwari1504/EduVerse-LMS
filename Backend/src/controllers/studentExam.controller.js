const Exam = require("../models/exam.model");
const ExamAttempt = require("../models/examAttempt.model");
const EnrolledUser = require("../models/enrolledUser.model");
const AppError = require("../utils/AppError");
const { assertId } = require("../utils/helpers");
const svc = require("../services/exam.service");

const ENROLLED = ["active", "completed"];
const ACTIVE_STATES = ["in_progress", "submitting"];

// the student's own attempt, or a 404 (never reveals another student's attempt)
const ownAttempt = async (studentId, attemptId) => {
  assertId(attemptId, "attempt id");
  const attempt = await ExamAttempt.findOne({ _id: attemptId, studentId });
  if (!attempt) throw new AppError("Attempt not found", 404);
  return attempt;
};

// an in-progress attempt whose deadline has passed is scored now (with the answers saved so far)
const settleExpired = async (attempt, now) => {
  if (attempt.status === "in_progress" && now > attempt.deadlineAt) {
    const done = await svc.finishAttempt(attempt._id, { studentId: attempt.studentId, now });
    return done || (await ExamAttempt.findOne({ _id: attempt._id }));
  }
  return attempt;
};

// GET /student/exams  (published exams of the courses the student is enrolled in)
exports.listExams = async (req, res, next) => {
  try {
    const now = new Date();
    const enrolled = await EnrolledUser.find({ userId: req.user._id, status: { $in: ENROLLED } }).select("courseId").lean();
    const courseIds = enrolled.map((e) => e.courseId);
    const exams = courseIds.length
      ? await Exam.find({ courseId: { $in: courseIds }, status: "published" }).sort({ startsAt: 1 }).populate("courseId", "title").lean()
      : [];
    const attempts = exams.length
      ? await ExamAttempt.find({ studentId: req.user._id, examId: { $in: exams.map((e) => e._id) } })
        .select("examId status attemptNumber score percentage passed").lean()
      : [];

    const rows = exams.map((exam) => {
      const mine = attempts.filter((a) => String(a.examId) === String(exam._id));
      const finished = mine.filter((a) => !ACTIVE_STATES.includes(a.status) && a.status !== "in_progress");
      const inProgress = mine.find((a) => a.status === "in_progress" || a.status === "submitting");
      const left = Math.max(exam.maxAttempts - finished.length, 0);
      const windowStatus = svc.windowOf(exam, now);
      const best = finished.reduce((b, a) => (b == null || (a.score ?? -1) > b.score ? a : b), null);
      return {
        id: exam._id,
        title: exam.title,
        courseId: exam.courseId?._id || exam.courseId,
        courseTitle: exam.courseId?.title || "",
        sectionName: exam.sectionName,
        durationMinutes: exam.durationMinutes,
        totalMarks: exam.totalMarks,
        passingMarks: exam.passingMarks,
        startsAt: exam.startsAt,
        endsAt: exam.endsAt,
        windowStatus,
        maxAttempts: exam.maxAttempts,
        attemptsUsed: finished.length,
        attemptsLeft: left,
        inProgressAttemptId: inProgress ? inProgress._id : null,
        canStart: windowStatus === "open" && !inProgress && left > 0,
        // best score is only shown when the instructor allows scores
        bestScore: exam.showScore && best ? best.score : null,
        bestPassed: exam.showScore && best ? !!best.passed : null
      };
    });
    res.status(200).json({ success: true, exams: rows });
  } catch (error) {
    next(error);
  }
};

// GET /student/exams/:examId
exports.getExam = async (req, res, next) => {
  try {
    assertId(req.params.examId, "examination id");
    const exam = await Exam.findOne({ _id: req.params.examId, status: "published" });
    if (!exam) throw new AppError("Examination not found", 404);
    await svc.assertEnrolled(req.user._id, exam.courseId);
    const now = new Date();
    const mine = await ExamAttempt.find({ examId: exam._id, studentId: req.user._id }).select("status attemptNumber").lean();
    const finished = mine.filter((a) => !ACTIVE_STATES.includes(a.status) && a.status !== "in_progress").length;
    const inProgress = mine.find((a) => a.status === "in_progress" || a.status === "submitting");
    const windowStatus = svc.windowOf(exam, now);
    res.status(200).json({
      success: true,
      exam: {
        ...svc.publicExamView(exam),
        windowStatus,
        attemptsUsed: finished,
        attemptsLeft: Math.max(exam.maxAttempts - finished, 0),
        inProgressAttemptId: inProgress ? inProgress._id : null,
        canStart: windowStatus === "open" && !inProgress && finished < exam.maxAttempts
      }
    });
  } catch (error) {
    next(error);
  }
};

// GET /student/exams/:examId/attempts  (attempt history, shown according to the instructor's settings)
exports.listHistory = async (req, res, next) => {
  try {
    assertId(req.params.examId, "examination id");
    const exam = await Exam.findOne({ _id: req.params.examId });
    if (!exam) throw new AppError("Examination not found", 404);
    const now = new Date();
    const attempts = await ExamAttempt.find({ examId: exam._id, studentId: req.user._id }).sort({ attemptNumber: -1 });
    const rows = [];
    for (const a of attempts) {
      const current = await settleExpired(a, now);
      if (ACTIVE_STATES.includes(current.status) || current.status === "in_progress") {
        rows.push({ id: current._id, attemptNumber: current.attemptNumber, status: current.status, startedAt: current.startedAt, deadlineAt: current.deadlineAt });
      } else {
        rows.push(svc.resultView(exam, current, now).attempt);
      }
    }
    res.status(200).json({ success: true, examTitle: exam.title, attempts: rows });
  } catch (error) {
    next(error);
  }
};

// POST /student/exams/:examId/attempts  (starts an attempt, or returns the one already in progress)
exports.startAttempt = async (req, res, next) => {
  try {
    assertId(req.params.examId, "examination id");
    const exam = await Exam.findOne({ _id: req.params.examId, status: "published" });
    if (!exam) throw new AppError("Examination not found", 404);
    await svc.assertEnrolled(req.user._id, exam.courseId);
    const now = new Date();
    const windowStatus = svc.windowOf(exam, now);
    if (windowStatus !== "open") throw new AppError(windowStatus === "upcoming" ? "This examination has not started yet" : "This examination has closed", 403);

    // resume an attempt that is still running (page refresh, second tab)
    let active = await ExamAttempt.findOne({ examId: exam._id, studentId: req.user._id, status: { $in: ACTIVE_STATES } });
    if (active) {
      active = await settleExpired(active, now);
      if (active.status === "submitting") throw new AppError("Your previous attempt is being submitted. Please wait a moment.", 409);
      if (active.status === "in_progress") {
        return res.status(200).json({ success: true, resumed: true, ...svc.inProgressView(active, now) });
      }
    }

    const all = await ExamAttempt.find({ examId: exam._id, studentId: req.user._id }).select("attemptNumber status").lean();
    const finished = all.filter((a) => !ACTIVE_STATES.includes(a.status) && a.status !== "in_progress").length;
    if (finished >= exam.maxAttempts) throw new AppError(`You have used all ${exam.maxAttempts} attempt${exam.maxAttempts === 1 ? "" : "s"} for this examination`, 403);

    const picked = await svc.pickQuestions(exam);
    if (picked.length === 0) throw new AppError("This examination has no questions yet", 409);
    const order = exam.randomizeQuestions ? svc.shuffle(picked) : picked;
    const snapshot = order.map((q) => svc.snapshotQuestion(q, exam));
    const attemptNumber = all.reduce((m, a) => Math.max(m, a.attemptNumber), 0) + 1;
    const deadlineAt = new Date(Math.min(now.getTime() + exam.durationMinutes * 60 * 1000, exam.endsAt.getTime()));

    let attempt;
    try {
      attempt = await ExamAttempt.create({
        examId: exam._id,
        studentId: req.user._id,
        courseId: exam.courseId,
        attemptNumber,
        status: "in_progress",
        startedAt: now,
        deadlineAt,
        questions: snapshot,
        answers: [],
        examTitle: exam.title,
        totalMarks: exam.totalMarks,
        passingMarks: exam.passingMarks,
        negativePenalty: exam.negativeMarking?.enabled ? exam.negativeMarking.penalty : 0
      });
    } catch (err) {
      // a parallel start won the race: return that attempt instead
      if (!svc.isMongoDuplicate(err)) throw err;
      const existing = await ExamAttempt.findOne({ examId: exam._id, studentId: req.user._id, status: { $in: ACTIVE_STATES } });
      if (!existing) throw new AppError("Could not start the attempt. Please try again.", 409);
      return res.status(200).json({ success: true, resumed: true, ...svc.inProgressView(existing, now) });
    }
    res.status(201).json({ success: true, resumed: false, message: "Attempt started", ...svc.inProgressView(attempt, now) });
  } catch (error) {
    next(error);
  }
};

// GET /student/attempts/:attemptId  (the running attempt, or the result once it is finished)
exports.getAttempt = async (req, res, next) => {
  try {
    const now = new Date();
    const attempt = await settleExpired(await ownAttempt(req.user._id, req.params.attemptId), now);
    if (attempt.status === "submitting") throw new AppError("Your answers are being submitted", 409);
    if (attempt.status === "in_progress") return res.status(200).json({ success: true, ...svc.inProgressView(attempt, now) });
    const exam = await Exam.findOne({ _id: attempt.examId });
    if (!exam) throw new AppError("Examination not found", 404);
    res.status(200).json({ success: true, ...svc.resultView(exam, attempt, now) });
  } catch (error) {
    next(error);
  }
};

// PUT /student/attempts/:attemptId/answers  (autosave: the whole set of answers sent so far)
exports.saveAnswers = async (req, res, next) => {
  try {
    const now = new Date();
    const attempt = await ownAttempt(req.user._id, req.params.attemptId);
    if (attempt.status !== "in_progress") throw new AppError("This attempt has already been submitted", 409);
    if (now > attempt.deadlineAt) {
      await settleExpired(attempt, now);
      throw new AppError("Time is up. Your answers were submitted.", 409, "EXPIRED");
    }

    const questions = new Map(attempt.questions.map((q) => [String(q.questionId), q]));
    const merged = new Map((attempt.answers || []).map((a) => [String(a.questionId), {
      questionId: a.questionId,
      optionIds: (a.optionIds || []).map(String),
      markedForReview: !!a.markedForReview
    }]));
    for (const a of req.body.answers) {
      const q = questions.get(String(a.questionId));
      if (!q) throw new AppError("That question is not part of this attempt", 400);
      const valid = new Set(q.options.map((o) => String(o._id)));
      const ids = [...new Set(a.optionIds)];
      if (ids.some((id) => !valid.has(id))) throw new AppError("That option does not belong to this question", 400);
      if (q.type === "single" && ids.length > 1) throw new AppError("Choose only one answer for this question", 400);
      merged.set(String(a.questionId), { questionId: q.questionId, optionIds: ids, markedForReview: a.markedForReview });
    }

    const saved = await ExamAttempt.findOneAndUpdate(
      { _id: attempt._id, studentId: req.user._id, status: "in_progress" },
      { $set: { answers: [...merged.values()], lastSavedAt: now } },
      { new: true }
    );
    if (!saved) throw new AppError("This attempt has already been submitted", 409);
    const list = [...merged.values()];
    res.status(200).json({
      success: true,
      savedAt: now,
      answered: list.filter((a) => a.optionIds.length > 0).length,
      markedForReview: list.filter((a) => a.markedForReview).length
    });
  } catch (error) {
    next(error);
  }
};

// POST /student/attempts/:attemptId/submit  (scored on the backend; a second submit is refused)
exports.submitAttempt = async (req, res, next) => {
  try {
    const now = new Date();
    const attempt = await ownAttempt(req.user._id, req.params.attemptId);
    if (attempt.status !== "in_progress") {
      throw new AppError(attempt.status === "submitting" ? "Your answers are being submitted" : "This attempt has already been submitted", 409);
    }
    const done = await svc.finishAttempt(attempt._id, { studentId: req.user._id, now });
    if (!done) throw new AppError("This attempt has already been submitted", 409);
    const exam = await Exam.findOne({ _id: done.examId });
    const late = done.status === "expired";
    res.status(200).json({
      success: true,
      message: late ? "Time was up, so your saved answers were submitted" : "Examination submitted",
      ...svc.resultView(exam, done, now)
    });
  } catch (error) {
    next(error);
  }
};
