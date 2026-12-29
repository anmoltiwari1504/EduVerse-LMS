const asyncHandler = require("../middlewares/asyncHandler");
const study = require("../services/ai/aiStudyTools.service");

exports.generateSummary = asyncHandler(async (req, res) => {
  const data = await study.generateSummary(req.user, req.body);
  res.status(200).json({ success: true, ...data });
});

exports.generateQuiz = asyncHandler(async (req, res) => {
  const data = await study.generateQuiz(req.user, req.body);
  res.status(201).json({ success: true, ...data });
});

exports.listQuestions = asyncHandler(async (req, res) => {
  const questions = await study.listGeneratedQuestions(req.user, {
    courseId: req.query.courseId,
    status: req.query.status,
  });
  res.status(200).json({ success: true, questions });
});

exports.evaluateQuiz = asyncHandler(async (req, res) => {
  const result = await study.evaluatePracticeQuiz(req.user, req.body);
  res.status(200).json({ success: true, ...result });
});

exports.updateQuestion = asyncHandler(async (req, res) => {
  const data = await study.updateGeneratedQuestion(req.user, req.params.id, req.body || {});
  res.status(200).json({ success: true, ...data });
});

exports.approveQuestion = asyncHandler(async (req, res) => {
  const data = await study.approveGeneratedQuestion(req.user, req.params.id, req.body || {});
  res.status(200).json({ success: true, ...data });
});

exports.rejectQuestion = asyncHandler(async (req, res) => {
  const data = await study.rejectGeneratedQuestion(req.user, req.params.id);
  res.status(200).json({ success: true, ...data });
});
