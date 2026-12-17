const Exam = require("../models/exam.model");
const Question = require("../models/question.model");
const QuestionBank = require("../models/questionBank.model");
const ExamAttempt = require("../models/examAttempt.model");
const AppError = require("../utils/AppError");
const { assertId, escapeRegex, pageMeta } = require("../utils/helpers");
const schema = require("../validators/exam.schema");
const svc = require("../services/exam.service");
const { ownedCourseIds } = require("../services/instructor.service");

const parse = (zodSchema, data) => {
  const r = zodSchema.safeParse(data);
  if (!r.success) throw new AppError(r.error.issues[0]?.message || "Invalid input", 400, "VALIDATION_ERROR");
  return r.data;
};

// ---- helpers ----
const optionsForInput = (q) => q.options.map((o) => ({ text: o.text, isCorrect: !!o.isCorrect }));

const questionInput = (q) => ({
  prompt: q.prompt,
  description: q.description || "",
  explanation: q.explanation || "",
  type: q.type,
  options: optionsForInput(q),
  difficulty: q.difficulty,
  topic: q.topic,
  category: q.category,
  marks: q.marks,
  isActive: q.isActive
});

// every question id must belong to this instructor; returns the ids checked
const assertOwnedQuestions = async (instructorId, ids) => {
  const unique = [...new Set(ids.map(String))];
  const count = await Question.countDocuments({ _id: { $in: unique }, instructorId });
  if (count !== unique.length) throw new AppError("Some questions do not belong to your question banks", 400);
};

const assertOwnedBanks = async (instructorId, ids) => {
  const unique = [...new Set(ids.map(String))];
  const count = await QuestionBank.countDocuments({ _id: { $in: unique }, instructorId });
  if (count !== unique.length) throw new AppError("Some question banks do not belong to you", 400);
};

// the exam's question pool must be able to supply an attempt right now
const assertPoolReady = async (exam) => {
  if (exam.selection.mode === "fixed") {
    const ids = exam.selection.questionIds.map(String);
    const active = await Question.countDocuments({ _id: { $in: ids }, instructorId: exam.instructorId, isActive: true });
    if (active !== new Set(ids).size) throw new AppError("Some questions in this examination are inactive or missing", 409);
    return;
  }
  const filter = { instructorId: exam.instructorId, isActive: true, bankId: { $in: exam.selection.bankIds.map(String) } };
  if (exam.selection.difficulty !== "any") filter.difficulty = exam.selection.difficulty;
  if (exam.selection.topic) filter.topic = exam.selection.topic;
  const pool = await Question.countDocuments(filter);
  if (pool < exam.selection.count) throw new AppError(`Only ${pool} matching questions are available; the exam draws ${exam.selection.count}`, 409);
};

const examConfig = (exam) => {
  const o = exam.toObject ? exam.toObject() : exam;
  return {
    courseId: String(o.courseId?._id || o.courseId),
    sectionName: o.sectionName || "",
    title: o.title,
    instructions: o.instructions || "",
    durationMinutes: o.durationMinutes,
    totalMarks: o.totalMarks,
    passingMarks: o.passingMarks,
    maxAttempts: o.maxAttempts,
    startsAt: o.startsAt,
    endsAt: o.endsAt,
    negativeMarking: { enabled: !!o.negativeMarking?.enabled, penalty: o.negativeMarking?.penalty || 0 },
    randomizeQuestions: !!o.randomizeQuestions,
    randomizeOptions: !!o.randomizeOptions,
    selection: {
      mode: o.selection.mode,
      questionIds: (o.selection.questionIds || []).map(String),
      bankIds: (o.selection.bankIds || []).map(String),
      count: o.selection.count || 0,
      difficulty: o.selection.difficulty || "any",
      topic: o.selection.topic || ""
    },
    showScore: !!o.showScore,
    showCorrectAnswers: o.showCorrectAnswers,
    showExplanations: !!o.showExplanations
  };
};

// ---- question banks ----
// GET /instructor/question-banks?courseId=
exports.listBanks = async (req, res, next) => {
  try {
    const { courseId } = req.validatedQuery;
    const filter = { instructorId: req.user._id };
    if (courseId) filter.courseId = assertId(courseId, "course id");
    const banks = await QuestionBank.find(filter).sort({ createdAt: -1 }).lean();
    const counts = banks.length
      ? await Question.find({ instructorId: req.user._id, bankId: { $in: banks.map((b) => b._id) } }).select("bankId isActive").lean()
      : [];
    const byBank = new Map();
    for (const q of counts) {
      const row = byBank.get(String(q.bankId)) || { questions: 0, active: 0 };
      row.questions += 1;
      if (q.isActive) row.active += 1;
      byBank.set(String(q.bankId), row);
    }
    res.status(200).json({
      success: true,
      banks: banks.map((b) => ({ ...b, ...(byBank.get(String(b._id)) || { questions: 0, active: 0 }) }))
    });
  } catch (error) {
    next(error);
  }
};

// POST /instructor/question-banks
exports.createBank = async (req, res, next) => {
  try {
    const data = req.body;
    if (data.courseId) {
      const owned = await ownedCourseIds(req.user._id);
      if (!owned.map(String).includes(String(data.courseId))) throw new AppError("Course not found", 404);
    }
    const bank = await QuestionBank.create({ ...data, instructorId: req.user._id });
    res.status(201).json({ success: true, message: "Question bank created", bank });
  } catch (error) {
    next(error);
  }
};

// PUT /instructor/question-banks/:bankId
exports.updateBank = async (req, res, next) => {
  try {
    const bank = await svc.findOwnedBank(req.user._id, req.params.bankId);
    const data = req.body;
    if (data.courseId) {
      const owned = await ownedCourseIds(req.user._id);
      if (!owned.map(String).includes(String(data.courseId))) throw new AppError("Course not found", 404);
    }
    for (const key of ["name", "description", "courseId"]) {
      if (data[key] !== undefined) bank[key] = data[key];
    }
    await bank.save();
    res.status(200).json({ success: true, message: "Question bank updated", bank });
  } catch (error) {
    next(error);
  }
};

// DELETE /instructor/question-banks/:bankId  (refused while an exam uses its questions)
exports.deleteBank = async (req, res, next) => {
  try {
    const bank = await svc.findOwnedBank(req.user._id, req.params.bankId);
    const questionIds = (await Question.find({ bankId: bank._id, instructorId: req.user._id }).select("_id").lean()).map((q) => q._id);
    const used = await Exam.countDocuments({
      instructorId: req.user._id,
      $or: [{ "selection.questionIds": { $in: questionIds } }, { "selection.bankIds": bank._id }]
    });
    if (used > 0) throw new AppError("This bank is used by an examination. Remove it from the exam first.", 409);
    await Question.deleteMany({ bankId: bank._id, instructorId: req.user._id });
    await QuestionBank.deleteOne({ _id: bank._id });
    res.status(200).json({ success: true, message: "Question bank deleted" });
  } catch (error) {
    next(error);
  }
};

// ---- questions ----
// GET /instructor/question-banks/:bankId/questions
exports.listQuestions = async (req, res, next) => {
  try {
    const bank = await svc.findOwnedBank(req.user._id, req.params.bankId);
    const { search, difficulty, topic, category, type, page, limit } = req.validatedQuery;
    const base = { bankId: bank._id, instructorId: req.user._id };
    const all = await Question.find(base).sort({ createdAt: 1 }).lean();
    const topics = [...new Set(all.map((q) => q.topic))].sort();
    const categories = [...new Set(all.map((q) => q.category))].sort();

    const rx = search ? new RegExp(escapeRegex(search), "i") : null;
    const filtered = all.filter((q) =>
      (!rx || rx.test(q.prompt))
      && (difficulty === "any" || q.difficulty === difficulty)
      && (!topic || q.topic === topic)
      && (!category || q.category === category)
      && (type === "any" || q.type === type));
    const skip = (page - 1) * limit;
    res.status(200).json({
      success: true,
      ...pageMeta(filtered.length, { page, limit }),
      topics,
      categories,
      questions: filtered.slice(skip, skip + limit)
    });
  } catch (error) {
    next(error);
  }
};

// POST /instructor/question-banks/:bankId/questions
exports.createQuestion = async (req, res, next) => {
  try {
    const bank = await svc.findOwnedBank(req.user._id, req.params.bankId);
    const question = await Question.create({ ...req.body, bankId: bank._id, instructorId: req.user._id });
    res.status(201).json({ success: true, message: "Question added", question });
  } catch (error) {
    next(error);
  }
};

// PUT /instructor/questions/:questionId  (the whole question is re-checked after merging the change)
exports.updateQuestion = async (req, res, next) => {
  try {
    const q = await svc.findOwnedQuestion(req.user._id, req.params.questionId);
    const merged = parse(schema.questionCreate, { ...questionInput(q), ...req.body });
    Object.assign(q, merged);
    await q.save();
    res.status(200).json({ success: true, message: "Question updated", question: q });
  } catch (error) {
    next(error);
  }
};

// DELETE /instructor/questions/:questionId  (refused while an exam uses it)
exports.deleteQuestion = async (req, res, next) => {
  try {
    const q = await svc.findOwnedQuestion(req.user._id, req.params.questionId);
    const used = await Exam.countDocuments({ instructorId: req.user._id, "selection.questionIds": q._id });
    if (used > 0) throw new AppError("This question is used by an examination. Deactivate it or remove it from the exam first.", 409);
    await Question.deleteOne({ _id: q._id });
    res.status(200).json({ success: true, message: "Question deleted" });
  } catch (error) {
    next(error);
  }
};

// ---- exams ----
// GET /instructor/exams?courseId=&status=
exports.listExams = async (req, res, next) => {
  try {
    const { courseId, status, page, limit } = req.validatedQuery;
    const courseIds = courseId ? [(await svc.findOwnedCourseForExam(req.user._id, courseId))._id] : await ownedCourseIds(req.user._id);
    const filter = { instructorId: req.user._id, courseId: { $in: courseIds } };
    if (status !== "all") filter.status = status;
    const exams = await Exam.find(filter).sort({ startsAt: -1 }).populate("courseId", "title").lean();
    const skip = (page - 1) * limit;
    const page1 = exams.slice(skip, skip + limit);
    const attempts = page1.length
      ? await ExamAttempt.find({ examId: { $in: page1.map((e) => e._id) } }).select("examId status").lean()
      : [];
    const counts = new Map();
    for (const a of attempts) {
      const row = counts.get(String(a.examId)) || { attempts: 0, inProgress: 0 };
      if (a.status === "in_progress" || a.status === "submitting") row.inProgress += 1;
      else row.attempts += 1;
      counts.set(String(a.examId), row);
    }
    res.status(200).json({
      success: true,
      ...pageMeta(exams.length, { page, limit }),
      exams: page1.map((e) => ({
        ...e,
        course: e.courseId ? { id: e.courseId._id, title: e.courseId.title } : null,
        ...(counts.get(String(e._id)) || { attempts: 0, inProgress: 0 })
      }))
    });
  } catch (error) {
    next(error);
  }
};

// POST /instructor/exams
exports.createExam = async (req, res, next) => {
  try {
    const data = parse(schema.examCreate, req.body);
    if (!data.courseId) throw new AppError("Choose a course for this examination", 400);
    await svc.findOwnedCourseForExam(req.user._id, data.courseId);
    if (data.selection.mode === "fixed") await assertOwnedQuestions(req.user._id, data.selection.questionIds);
    else await assertOwnedBanks(req.user._id, data.selection.bankIds);
    const exam = await Exam.create({ ...data, instructorId: req.user._id, status: "draft" });
    res.status(201).json({ success: true, message: "Examination created as a draft", exam });
  } catch (error) {
    next(error);
  }
};

// GET /instructor/exams/:examId
exports.getExam = async (req, res, next) => {
  try {
    const exam = await svc.findOwnedExam(req.user._id, req.params.examId);
    const questionIds = exam.selection.questionIds || [];
    const selected = questionIds.length
      ? await Question.find({ _id: { $in: questionIds } }).select("prompt type marks difficulty topic category isActive").lean()
      : [];
    const attempts = await ExamAttempt.countDocuments({ examId: exam._id });
    res.status(200).json({
      success: true,
      exam: { id: exam._id, status: exam.status, publishedAt: exam.publishedAt, config: examConfig(exam), attempts },
      selectedQuestions: questionIds.map((id) => selected.find((q) => String(q._id) === String(id))).filter(Boolean)
    });
  } catch (error) {
    next(error);
  }
};

// Fields that change scoring or the question set. Once a student has started, these are locked.
const LOCKED_AFTER_START = ["selection", "totalMarks", "passingMarks", "durationMinutes", "negativeMarking", "randomizeQuestions", "randomizeOptions", "maxAttempts"];

// PUT /instructor/exams/:examId
exports.updateExam = async (req, res, next) => {
  try {
    const exam = await svc.findOwnedExam(req.user._id, req.params.examId);
    if (exam.status === "archived") throw new AppError("Archived examinations cannot be edited", 409);
    const attempts = await ExamAttempt.countDocuments({ examId: exam._id });
    const body = req.body || {};
    const changed = Object.keys(body);
    if (attempts > 0) {
      const locked = changed.filter((k) => LOCKED_AFTER_START.includes(k));
      if (locked.length) throw new AppError(`Students have already started this examination, so ${locked.join(", ")} cannot change`, 409);
    }
    const current = examConfig(exam);
    const merged = parse(schema.examCreate, { ...current, ...body, courseId: current.courseId });
    if (merged.selection.mode === "fixed") await assertOwnedQuestions(req.user._id, merged.selection.questionIds);
    else await assertOwnedBanks(req.user._id, merged.selection.bankIds);
    Object.assign(exam, { ...merged, courseId: exam.courseId });
    await exam.save();
    res.status(200).json({ success: true, message: "Examination updated", exam });
  } catch (error) {
    next(error);
  }
};

// DELETE /instructor/exams/:examId  (only without attempts; otherwise archive it)
exports.deleteExam = async (req, res, next) => {
  try {
    const exam = await svc.findOwnedExam(req.user._id, req.params.examId);
    const attempts = await ExamAttempt.countDocuments({ examId: exam._id });
    if (attempts > 0) throw new AppError("Students have attempted this examination. Archive it instead to keep the results.", 409);
    await Exam.deleteOne({ _id: exam._id });
    res.status(200).json({ success: true, message: "Examination deleted" });
  } catch (error) {
    next(error);
  }
};

// POST /instructor/exams/:examId/status  { action: publish | unpublish | archive }
exports.changeStatus = async (req, res, next) => {
  try {
    const exam = await svc.findOwnedExam(req.user._id, req.params.examId);
    const { action } = req.body;
    if (action === "publish") {
      parse(schema.examCreate, examConfig(exam));
      if (exam.endsAt <= new Date()) throw new AppError("The end date has passed. Set a future end date before publishing.", 400);
      await assertPoolReady(exam);
      exam.status = "published";
      exam.publishedAt = exam.publishedAt || new Date();
    } else if (action === "unpublish") {
      exam.status = "draft";
    } else {
      exam.status = "archived";
    }
    await exam.save();
    const message = { publish: "Examination published", unpublish: "Examination moved to drafts", archive: "Examination archived" }[action];
    res.status(200).json({ success: true, message, exam });
  } catch (error) {
    next(error);
  }
};

// GET /instructor/exams/:examId/preview  (instructor view: includes the answer key; a random exam draws a sample)
exports.previewExam = async (req, res, next) => {
  try {
    const exam = await svc.findOwnedExam(req.user._id, req.params.examId);
    await assertPoolReady(exam);
    const picked = await svc.pickQuestions(exam);
    const order = exam.randomizeQuestions && exam.selection.mode === "fixed" ? svc.shuffle(picked) : picked;
    res.status(200).json({
      success: true,
      preview: {
        title: exam.title,
        instructions: exam.instructions,
        durationMinutes: exam.durationMinutes,
        totalMarks: exam.totalMarks,
        passingMarks: exam.passingMarks,
        negativeMarking: { enabled: !!exam.negativeMarking?.enabled, penalty: exam.negativeMarking?.penalty || 0 },
        status: exam.status,
        note: exam.selection.mode === "random" ? "Random selection: each student gets a different sample. This preview shows one sample." : "",
        questions: order.map((q) => ({
          id: q._id,
          prompt: q.prompt,
          description: q.description,
          explanation: q.explanation,
          type: q.type,
          marks: q.marks,
          options: (exam.randomizeOptions ? svc.shuffle(q.options) : q.options).map((o) => ({ id: o._id, text: o.text, isCorrect: !!o.isCorrect }))
        }))
      }
    });
  } catch (error) {
    next(error);
  }
};

exports.examConfig = examConfig;
