const asyncHandler = require("../middlewares/asyncHandler");
const learningPath = require("../services/ai/aiLearningPath.service");

exports.getInsights = asyncHandler(async (req, res) => {
  const data = await learningPath.getLearningInsights(req.user._id);
  res.status(200).json({ success: true, ...data });
});

exports.generatePlan = asyncHandler(async (req, res) => {
  const data = await learningPath.generateLearningPlan(req.user, req.body || {});
  res.status(200).json({ success: true, ...data });
});

exports.updateGoal = asyncHandler(async (req, res) => {
  const data = await learningPath.updatePlanGoal(req.user._id, req.params.goalId, req.body.completed);
  res.status(200).json({ success: true, ...data });
});
