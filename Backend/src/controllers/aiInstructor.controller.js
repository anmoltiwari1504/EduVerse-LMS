const asyncHandler = require("../middlewares/asyncHandler");
const aiInstructor = require("../services/ai/aiInstructor.service");

exports.analyzeSubmission = asyncHandler(async (req, res) => {
  const data = await aiInstructor.analyzeSubmission(req.user, req.params.submissionId, req.body || {});
  res.status(200).json({ success: true, ...data });
});

exports.getCourseInsights = asyncHandler(async (req, res) => {
  const data = await aiInstructor.getCourseInsights(req.user, req.params.courseId);
  res.status(200).json({ success: true, ...data });
});

exports.generateContent = asyncHandler(async (req, res) => {
  const data = await aiInstructor.generateCourseContent(req.user, req.body);
  res.status(200).json({ success: true, ...data });
});
