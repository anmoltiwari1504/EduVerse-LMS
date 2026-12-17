const Exam = require("../models/exam.model");
const ExamAttempt = require("../models/examAttempt.model");
const Visiter = require("../models/Visiter.model");
const AppError = require("../utils/AppError");
const { assertId, pageMeta } = require("../utils/helpers");
const svc = require("../services/exam.service");
const { ownedCourseIds } = require("../services/instructor.service");

const FINISHED = ["submitted", "expired"];
const round2 = svc.round2;
const studentName = (v) => (v ? `${v.firstname || ""} ${v.lastname || ""}`.trim() || v.usermail || "Student" : "Student");

const dayKey = (d) => new Date(d).toISOString().slice(0, 10);

// date range in UTC days; default is the last 30 days
const parseRange = (from, to) => {
  const end = to ? new Date(`${to}T23:59:59.999Z`) : new Date();
  const start = from ? new Date(`${from}T00:00:00.000Z`) : new Date(end.getTime() - 29 * 24 * 60 * 60 * 1000);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw new AppError("Invalid date range", 400);
  if (start > end) throw new AppError("The start date must be before the end date", 400);
  if (end - start > 732 * 24 * 60 * 60 * 1000) throw new AppError("The range can be at most two years", 400);
  return { start, end };
};

// summary numbers over a list of finished attempts
const summarize = (list, passingOf) => {
  const pct = list.map((a) => a.percentage || 0);
  const avg = pct.length ? round2(pct.reduce((s, v) => s + v, 0) / pct.length) : 0;
  const passed = list.filter((a) => a.passed).length;
  return {
    attempts: list.length,
    students: new Set(list.map((a) => String(a.studentId))).size,
    averagePercentage: avg,
    highestScore: list.length ? Math.max(...list.map((a) => a.score || 0)) : null,
    lowestScore: list.length ? Math.min(...list.map((a) => a.score || 0)) : null,
    passRate: list.length ? round2((passed / list.length) * 100) : 0,
    passingOf: passingOf ?? null
  };
};

const ownedExamOrThrow = (instructorId, examId) => svc.findOwnedExam(instructorId, examId);

// GET /instructor/exams/:examId/analytics
exports.examAnalytics = async (req, res, next) => {
  try {
    const exam = await ownedExamOrThrow(req.user._id, req.params.examId);
    const attempts = await ExamAttempt.find({ examId: exam._id, status: { $in: FINISHED } }).lean();
    const summary = summarize(attempts, exam.passingMarks);

    // question-wise performance, from the outcome stored on each finished attempt
    const perQuestion = new Map();
    for (const a of attempts) {
      const prompts = new Map(a.questions.map((q) => [String(q.questionId), q.prompt]));
      for (const r of a.results || []) {
        const key = String(r.questionId);
        const row = perQuestion.get(key) || { questionId: r.questionId, prompt: prompts.get(key) || "", answered: 0, correct: 0, wrong: 0, unanswered: 0 };
        row[r.outcome] += 1;
        perQuestion.set(key, row);
      }
    }
    const questionStats = [...perQuestion.values()].map((row) => {
      const total = row.correct + row.wrong + row.unanswered;
      return {
        ...row,
        correctRate: total ? round2((row.correct / total) * 100) : 0,
        wrongRate: total ? round2((row.wrong / total) * 100) : 0,
        unansweredRate: total ? round2((row.unanswered / total) * 100) : 0
      };
    });

    // best finished attempt per student
    const best = new Map();
    for (const a of attempts) {
      const k = String(a.studentId);
      const cur = best.get(k);
      if (!cur || (a.score || 0) > (cur.score || 0)) best.set(k, a);
    }
    const names = await Visiter.find({ _id: { $in: [...best.keys()] } }).select("firstname lastname usermail").lean();
    const nameOf = new Map(names.map((n) => [String(n._id), n]));
    const students = [...best.values()].map((a) => {
      const count = attempts.filter((x) => String(x.studentId) === String(a.studentId)).length;
      return {
        studentId: a.studentId,
        name: studentName(nameOf.get(String(a.studentId))),
        email: nameOf.get(String(a.studentId))?.usermail || "",
        attempts: count,
        bestScore: a.score,
        bestPercentage: a.percentage,
        passed: !!a.passed,
        lastSubmittedAt: attempts.filter((x) => String(x.studentId) === String(a.studentId)).reduce((m, x) => (x.submittedAt > m ? x.submittedAt : m), a.submittedAt)
      };
    }).sort((x, y) => y.bestScore - x.bestScore);

    res.status(200).json({
      success: true,
      exam: { id: exam._id, title: exam.title, totalMarks: exam.totalMarks, passingMarks: exam.passingMarks },
      summary,
      questionStats,
      students
    });
  } catch (error) {
    next(error);
  }
};

// GET /instructor/analytics/exams?from=&to=&courseId=   (course-wise examination performance)
exports.courseAnalytics = async (req, res, next) => {
  try {
    const { from, to, courseId } = req.validatedQuery;
    const { start, end } = parseRange(from, to);
    const courseIds = courseId ? [assertId(courseId, "course id")] : await ownedCourseIds(req.user._id);
    const exams = await Exam.find({ instructorId: req.user._id, courseId: { $in: courseIds } }).populate("courseId", "title").lean();
    const examIds = exams.map((e) => e._id);
    const attempts = examIds.length
      ? await ExamAttempt.find({ examId: { $in: examIds }, status: { $in: FINISHED }, submittedAt: { $gte: start, $lte: end } }).lean()
      : [];

    const perExam = exams.map((exam) => {
      const mine = attempts.filter((a) => String(a.examId) === String(exam._id));
      return {
        examId: exam._id,
        title: exam.title,
        courseTitle: exam.courseId?.title || "",
        status: exam.status,
        ...summarize(mine, exam.passingMarks)
      };
    }).sort((a, b) => b.attempts - a.attempts);

    const series = new Map();
    for (let t = start.getTime(); t <= end.getTime(); t += 24 * 60 * 60 * 1000) series.set(dayKey(t), { date: dayKey(t), attempts: 0 });
    for (const a of attempts) {
      const row = series.get(dayKey(a.submittedAt));
      if (row) row.attempts += 1;
    }

    res.status(200).json({
      success: true,
      range: { from: dayKey(start), to: dayKey(end) },
      summary: summarize(attempts, null),
      series: [...series.values()],
      perExam
    });
  } catch (error) {
    next(error);
  }
};

// GET /instructor/exams/:examId/attempts?studentId=&status=&page=&limit=
exports.listAttempts = async (req, res, next) => {
  try {
    const exam = await ownedExamOrThrow(req.user._id, req.params.examId);
    const { studentId, status, page, limit } = req.validatedQuery;
    const filter = { examId: exam._id };
    if (studentId) filter.studentId = assertId(studentId, "student id");
    filter.status = status === "all" ? { $in: [...FINISHED, "in_progress", "submitting"] } : status;
    const all = await ExamAttempt.find(filter).sort({ submittedAt: -1, startedAt: -1 }).lean();
    const names = await Visiter.find({ _id: { $in: [...new Set(all.map((a) => String(a.studentId)))] } }).select("firstname lastname usermail").lean();
    const nameOf = new Map(names.map((n) => [String(n._id), n]));
    const skip = (page - 1) * limit;
    res.status(200).json({
      success: true,
      ...pageMeta(all.length, { page, limit }),
      attempts: all.slice(skip, skip + limit).map((a) => ({
        id: a._id,
        studentId: a.studentId,
        studentName: studentName(nameOf.get(String(a.studentId))),
        studentEmail: nameOf.get(String(a.studentId))?.usermail || "",
        attemptNumber: a.attemptNumber,
        status: a.status,
        score: a.score ?? null,
        totalMarks: a.totalMarks,
        percentage: a.percentage ?? null,
        passed: a.passed ?? null,
        correctCount: a.correctCount ?? 0,
        wrongCount: a.wrongCount ?? 0,
        unansweredCount: a.unansweredCount ?? 0,
        timeTakenSeconds: a.timeTakenSeconds ?? 0,
        startedAt: a.startedAt,
        submittedAt: a.submittedAt ?? null
      }))
    });
  } catch (error) {
    next(error);
  }
};

// GET /instructor/attempts/:attemptId  (the submitted answers next to the answer key)
exports.getAttempt = async (req, res, next) => {
  try {
    assertId(req.params.attemptId, "attempt id");
    const attempt = await ExamAttempt.findOne({ _id: req.params.attemptId }).lean();
    if (!attempt) throw new AppError("Attempt not found", 404);
    const exam = await Exam.findOne({ _id: attempt.examId, instructorId: req.user._id }).lean();
    if (!exam) throw new AppError("Attempt not found", 404);
    const student = await Visiter.findOne({ _id: attempt.studentId }).select("firstname lastname usermail").lean();
    const answerBy = new Map((attempt.answers || []).map((a) => [String(a.questionId), a]));
    const resultBy = new Map((attempt.results || []).map((r) => [String(r.questionId), r]));
    res.status(200).json({
      success: true,
      attempt: {
        id: attempt._id,
        examId: attempt.examId,
        examTitle: attempt.examTitle,
        studentName: studentName(student),
        studentEmail: student?.usermail || "",
        attemptNumber: attempt.attemptNumber,
        status: attempt.status,
        startedAt: attempt.startedAt,
        submittedAt: attempt.submittedAt ?? null,
        timeTakenSeconds: attempt.timeTakenSeconds,
        score: attempt.score ?? null,
        totalMarks: attempt.totalMarks,
        passingMarks: attempt.passingMarks,
        percentage: attempt.percentage ?? null,
        passed: attempt.passed ?? null,
        correctCount: attempt.correctCount ?? 0,
        wrongCount: attempt.wrongCount ?? 0,
        unansweredCount: attempt.unansweredCount ?? 0
      },
      questions: attempt.questions.map((q) => {
        const a = answerBy.get(String(q.questionId));
        const r = resultBy.get(String(q.questionId));
        const selected = new Set((a?.optionIds || []).map(String));
        return {
          id: q.questionId,
          prompt: q.prompt,
          type: q.type,
          marks: q.marks,
          explanation: q.explanation,
          outcome: r?.outcome || "unanswered",
          awarded: r?.awarded ?? 0,
          markedForReview: !!a?.markedForReview,
          options: q.options.map((o) => ({ id: o._id, text: o.text, isCorrect: o.isCorrect, selected: selected.has(String(o._id)) }))
        };
      })
    });
  } catch (error) {
    next(error);
  }
};

// CSV cell: quoted, and protected against spreadsheet formulas
const csvCell = (v) => {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

// GET /instructor/exams/:examId/export.csv
exports.exportCsv = async (req, res, next) => {
  try {
    const exam = await ownedExamOrThrow(req.user._id, req.params.examId);
    const attempts = await ExamAttempt.find({ examId: exam._id, status: { $in: FINISHED } }).sort({ studentId: 1, attemptNumber: 1 }).lean();
    const names = await Visiter.find({ _id: { $in: [...new Set(attempts.map((a) => String(a.studentId)))] } }).select("firstname lastname usermail").lean();
    const nameOf = new Map(names.map((n) => [String(n._id), n]));
    const header = ["Student", "Email", "Attempt", "Status", "Score", "Total marks", "Percentage", "Passed", "Correct", "Wrong", "Unanswered", "Time taken (s)", "Submitted at"];
    const lines = [header.map(csvCell).join(",")];
    for (const a of attempts) {
      const who = nameOf.get(String(a.studentId));
      lines.push([
        studentName(who), who?.usermail || "", a.attemptNumber, a.status, a.score, a.totalMarks, a.percentage,
        a.passed ? "Yes" : "No", a.correctCount, a.wrongCount, a.unansweredCount, a.timeTakenSeconds,
        a.submittedAt ? new Date(a.submittedAt).toISOString() : ""
      ].map(csvCell).join(","));
    }
    const safeTitle = String(exam.title).replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase() || "exam";
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${safeTitle}-results.csv"`);
    res.status(200).send(`﻿${lines.join("\r\n")}\r\n`);
  } catch (error) {
    next(error);
  }
};
