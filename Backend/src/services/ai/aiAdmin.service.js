const mongoose = require("mongoose");
const AiSettings = require("../../models/aiSettings.model");
const AiUsage = require("../../models/aiUsage.model");
const AiDocument = require("../../models/aiDocument.model");
const { getAiConfig } = require("../../config/ai");

let cachedSettings = null;
let cachedAt = 0;
const CACHE_TTL_MS = 15_000;

const defaultSettingsFromEnv = () => {
  const cfg = getAiConfig();
  return {
    key: "ai_global",
    globalEnabled: cfg.enabled,
    features: {
      tutor: true,
      rag: true,
      studyTools: true,
      learningPath: true,
      instructorAssistant: true,
    },
    dailyUserRequestLimit: cfg.dailyUserRequestLimit,
    monthlyBudgetUsd: cfg.monthlyBudgetUsd,
    maxInputChars: cfg.maxInputChars,
  };
};

const getAiSettings = async ({ bypassCache = false } = {}) => {
  if (!bypassCache && cachedSettings && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedSettings;
  }
  if (mongoose.connection.readyState !== 1) {
    return defaultSettingsFromEnv();
  }
  const doc = await AiSettings.findOne({ key: "ai_global" }).lean();
  cachedSettings = doc || defaultSettingsFromEnv();
  cachedAt = Date.now();
  return cachedSettings;
};

const invalidateSettingsCache = () => {
  cachedSettings = null;
  cachedAt = 0;
};

const updateAiSettings = async (patch = {}, adminId = null) => {
  const current = await getAiSettings({ bypassCache: true });
  const next = {
    globalEnabled: patch.globalEnabled ?? current.globalEnabled,
    features: {
      tutor: patch.features?.tutor ?? current.features?.tutor ?? true,
      rag: patch.features?.rag ?? current.features?.rag ?? true,
      studyTools: patch.features?.studyTools ?? current.features?.studyTools ?? true,
      learningPath: patch.features?.learningPath ?? current.features?.learningPath ?? true,
      instructorAssistant: patch.features?.instructorAssistant ?? current.features?.instructorAssistant ?? true,
    },
    dailyUserRequestLimit: patch.dailyUserRequestLimit ?? current.dailyUserRequestLimit,
    monthlyBudgetUsd: patch.monthlyBudgetUsd ?? current.monthlyBudgetUsd,
    maxInputChars: patch.maxInputChars ?? current.maxInputChars,
    updatedBy: adminId,
  };

  const doc = await AiSettings.findOneAndUpdate(
    { key: "ai_global" },
    { $set: next },
    { upsert: true, new: true }
  ).lean();

  invalidateSettingsCache();
  return doc;
};

const getAdminAnalytics = async () => {
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const startOfMonth = new Date(startOfDay);
  startOfMonth.setUTCDate(1);

  const [totalsAgg, dailyAgg, monthlyAgg, byFeature, byModel, topUsers, failedDocs] = await Promise.all([
    AiUsage.aggregate([
      {
        $group: {
          _id: null,
          totalRequests: { $sum: 1 },
          failedRequests: { $sum: { $cond: [{ $ne: ["$status", "success"] }, 1, 0] } },
          inputTokens: { $sum: "$inputTokens" },
          outputTokens: { $sum: "$outputTokens" },
          estimatedCostUsd: { $sum: "$estimatedCostUsd" },
        },
      },
    ]),
    AiUsage.countDocuments({ createdAt: { $gte: startOfDay } }),
    AiUsage.aggregate([
      { $match: { createdAt: { $gte: startOfMonth } } },
      {
        $group: {
          _id: null,
          requests: { $sum: 1 },
          estimatedCostUsd: { $sum: "$estimatedCostUsd" },
        },
      },
    ]),
    AiUsage.aggregate([
      {
        $group: {
          _id: "$feature",
          requests: { $sum: 1 },
          failed: { $sum: { $cond: [{ $ne: ["$status", "success"] }, 1, 0] } },
          inputTokens: { $sum: "$inputTokens" },
          outputTokens: { $sum: "$outputTokens" },
          estimatedCostUsd: { $sum: "$estimatedCostUsd" },
        },
      },
      { $sort: { requests: -1 } },
    ]),
    AiUsage.aggregate([
      {
        $group: {
          _id: "$model",
          requests: { $sum: 1 },
          inputTokens: { $sum: "$inputTokens" },
          outputTokens: { $sum: "$outputTokens" },
          estimatedCostUsd: { $sum: "$estimatedCostUsd" },
        },
      },
      { $sort: { requests: -1 } },
    ]),
    AiUsage.aggregate([
      {
        $group: {
          _id: "$userId",
          requests: { $sum: 1 },
          inputTokens: { $sum: "$inputTokens" },
          outputTokens: { $sum: "$outputTokens" },
          estimatedCostUsd: { $sum: "$estimatedCostUsd" },
        },
      },
      { $sort: { requests: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: "visiters",
          localField: "_id",
          foreignField: "_id",
          as: "user",
        },
      },
      {
        $project: {
          userId: "$_id",
          requests: 1,
          inputTokens: 1,
          outputTokens: 1,
          estimatedCostUsd: 1,
          name: { $arrayElemAt: ["$user.firstname", 0] },
          email: { $arrayElemAt: ["$user.usermail", 0] },
        },
      },
    ]),
    AiDocument.find({ status: "failed" })
      .select("title courseId sourceType errorMessage updatedAt")
      .populate("courseId", "title")
      .sort({ updatedAt: -1 })
      .limit(20)
      .lean(),
  ]);

  const totals = totalsAgg[0] || {
    totalRequests: 0,
    failedRequests: 0,
    inputTokens: 0,
    outputTokens: 0,
    estimatedCostUsd: 0,
  };
  const monthly = monthlyAgg[0] || { requests: 0, estimatedCostUsd: 0 };

  return {
    totals: {
      totalRequests: totals.totalRequests,
      dailyRequests: dailyAgg,
      monthlyRequests: monthly.requests,
      failedRequests: totals.failedRequests,
      inputTokens: totals.inputTokens,
      outputTokens: totals.outputTokens,
      estimatedCostUsd: Math.round((totals.estimatedCostUsd || 0) * 10000) / 10000,
      monthlyEstimatedCostUsd: Math.round((monthly.estimatedCostUsd || 0) * 10000) / 10000,
    },
    byFeature,
    byModel,
    topUsers,
    failedDocuments: failedDocs,
  };
};

module.exports = {
  getAiSettings,
  updateAiSettings,
  invalidateSettingsCache,
  getAdminAnalytics,
};
