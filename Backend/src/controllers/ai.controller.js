const asyncHandler = require("../middlewares/asyncHandler");
const { getPublicAiStatus, createChatCompletion } = require("../services/ai/aiProvider.service");
const { getUserUsageSummary } = require("../services/ai/aiUsage.service");

exports.getStatus = asyncHandler(async (req, res) => {
  const status = getPublicAiStatus();
  const usage = await getUserUsageSummary(req.user._id);

  res.status(200).json({
    success: true,
    ai: status,
    usage,
  });
});

exports.getUsage = asyncHandler(async (req, res) => {
  const usage = await getUserUsageSummary(req.user._id);
  res.status(200).json({
    success: true,
    usage,
  });
});

exports.ping = asyncHandler(async (req, res) => {
  const prompt = req.body?.prompt || "Reply with exactly: OK";
  const result = await createChatCompletion({
    userId: req.user._id,
    feature: "health",
    maxTokens: 32,
    temperature: 0,
    messages: [
      { role: "system", content: "You are a concise health-check assistant." },
      { role: "user", content: prompt },
    ],
  });

  res.status(200).json({
    success: true,
    reply: result.content,
    model: result.model,
    usage: result.usage,
    durationMs: result.durationMs,
  });
});
