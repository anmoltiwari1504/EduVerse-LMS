const mongoose = require("mongoose");
const AiUsage = require("../../models/aiUsage.model");
const { getAiConfig } = require("../../config/ai");
const logger = require("../../utils/logger");

// Approximate USD per 1M tokens for common OpenAI models (used for cost tracking only).
const MODEL_PRICING_PER_1M = {
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  "gpt-4o": { input: 2.5, output: 10.0 },
  "gpt-4.1-mini": { input: 0.4, output: 1.6 },
  "text-embedding-3-small": { input: 0.02, output: 0 },
  "text-embedding-3-large": { input: 0.13, output: 0 },
};

const estimateCostUsd = (model, inputTokens = 0, outputTokens = 0) => {
  const p = MODEL_PRICING_PER_1M[model] || { input: 0.5, output: 1.5 };
  const cost = (inputTokens * p.input + outputTokens * p.output) / 1_000_000;
  return Math.round(cost * 1_000_000) / 1_000_000;
};

const recordUsage = async ({
  userId,
  feature = "other",
  model,
  inputTokens = 0,
  outputTokens = 0,
  status = "success",
  errorCode = "",
  durationMs = 0,
}) => {
  if (!userId) return null;
  try {
    const estimatedCostUsd = estimateCostUsd(model, inputTokens, outputTokens);
    return await AiUsage.create({
      userId,
      feature,
      model: model || "unknown",
      inputTokens,
      outputTokens,
      estimatedCostUsd,
      status,
      errorCode,
      durationMs,
    });
  } catch (err) {
    logger.warn({ err: err.message, feature }, "Failed to record AI usage");
    return null;
  }
};

const getUserUsageSummary = async (userId) => {
  const cfg = getAiConfig();
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const startOfMonth = new Date(startOfDay);
  startOfMonth.setUTCDate(1);

  const uid = new mongoose.Types.ObjectId(userId);
  const [dailyAgg, monthlyAgg] = await Promise.all([
    AiUsage.aggregate([
      { $match: { userId: uid, createdAt: { $gte: startOfDay } } },
      {
        $group: {
          _id: null,
          requests: { $sum: 1 },
          inputTokens: { $sum: "$inputTokens" },
          outputTokens: { $sum: "$outputTokens" },
        },
      },
    ]),
    AiUsage.aggregate([
      { $match: { userId: uid, createdAt: { $gte: startOfMonth } } },
      {
        $group: {
          _id: null,
          requests: { $sum: 1 },
          inputTokens: { $sum: "$inputTokens" },
          outputTokens: { $sum: "$outputTokens" },
          estimatedCostUsd: { $sum: "$estimatedCostUsd" },
        },
      },
    ]),
  ]);

  const daily = dailyAgg[0] || { requests: 0, inputTokens: 0, outputTokens: 0 };
  const monthly = monthlyAgg[0] || {
    requests: 0,
    inputTokens: 0,
    outputTokens: 0,
    estimatedCostUsd: 0,
  };

  return {
    dailyRequests: daily.requests,
    dailyRequestLimit: cfg.dailyUserRequestLimit,
    dailyRemaining: Math.max(0, cfg.dailyUserRequestLimit - daily.requests),
    monthlyRequests: monthly.requests,
    monthlyInputTokens: monthly.inputTokens,
    monthlyOutputTokens: monthly.outputTokens,
    monthlyEstimatedCostUsd: Math.round((monthly.estimatedCostUsd || 0) * 10000) / 10000,
    monthlyBudgetUsd: cfg.monthlyBudgetUsd,
  };
};

module.exports = {
  estimateCostUsd,
  recordUsage,
  getUserUsageSummary,
};
