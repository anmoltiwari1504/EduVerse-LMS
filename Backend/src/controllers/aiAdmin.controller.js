const asyncHandler = require("../middlewares/asyncHandler");
const aiAdmin = require("../services/ai/aiAdmin.service");
const { getPublicAiStatus } = require("../services/ai/aiProvider.service");

exports.getOverview = asyncHandler(async (req, res) => {
  const [settings, analytics] = await Promise.all([
    aiAdmin.getAiSettings({ bypassCache: true }),
    aiAdmin.getAdminAnalytics(),
  ]);
  res.status(200).json({
    success: true,
    status: getPublicAiStatus(),
    settings,
    analytics,
  });
});

exports.updateSettings = asyncHandler(async (req, res) => {
  const settings = await aiAdmin.updateAiSettings(req.body || {}, req.user._id);
  res.status(200).json({ success: true, settings });
});
