const AppError = require("../utils/AppError");
const { getAiConfig } = require("../config/ai");
const { hit } = require("../utils/rateLimit");
const { getUserUsageSummary } = require("../services/ai/aiUsage.service");
const { getAiSettings } = require("../services/ai/aiAdmin.service");

const requireAiEnabled = async (req, res, next) => {
  try {
    const cfg = getAiConfig();
    if (!cfg.enabled) {
      return next(new AppError("AI features are currently disabled.", 503, "AI_DISABLED"));
    }
    if (!cfg.configured) {
      return next(new AppError("AI service is not configured.", 503, "AI_NOT_CONFIGURED"));
    }
    const settings = await getAiSettings();
    if (settings && settings.globalEnabled === false) {
      return next(new AppError("AI features are temporarily disabled by an administrator.", 503, "AI_DISABLED_BY_ADMIN"));
    }
    next();
  } catch (err) {
    next(err);
  }
};

const aiRateLimit = (feature = "ai") => (req, res, next) => {
  const cfg = getAiConfig();
  const key = `ai:${feature}:${req.user?._id || req.ip}`;
  const r = hit(key, cfg.rateLimitMax, cfg.rateLimitWindowMs);
  if (!r.ok) {
    res.set("Retry-After", String(r.retryAfter));
    return next(new AppError("Too many AI requests. Please wait a moment and try again.", 429, "AI_RATE_LIMITED"));
  }
  next();
};

const enforceAiInputSize = async (req, res, next) => {
  try {
    const cfg = getAiConfig();
    const settings = await getAiSettings();
    const maxChars = settings?.maxInputChars || cfg.maxInputChars;
    const serialized = JSON.stringify(req.body || {});
    if (serialized.length > maxChars) {
      return next(new AppError(`Input exceeds maximum allowed size of ${maxChars} characters.`, 413, "AI_INPUT_TOO_LARGE"));
    }
    next();
  } catch (err) {
    next(err);
  }
};

const enforceAiBudget = async (req, res, next) => {
  try {
    const cfg = getAiConfig();
    if (!req.user?._id) return next();
    const settings = await getAiSettings();
    const dailyLimit = settings?.dailyUserRequestLimit ?? cfg.dailyUserRequestLimit;
    const monthlyBudget = settings?.monthlyBudgetUsd ?? cfg.monthlyBudgetUsd;

    const summary = await getUserUsageSummary(req.user._id);
    // Admins bypass personal daily limits when troubleshooting
    if (req.user.role !== "admin" && summary.dailyRequests >= dailyLimit) {
      return next(new AppError("Daily AI request limit reached. Please try again tomorrow.", 429, "AI_DAILY_LIMIT_REACHED"));
    }
    if (monthlyBudget > 0 && req.user.role !== "admin" && summary.monthlyEstimatedCostUsd >= monthlyBudget) {
      return next(new AppError("Monthly AI usage budget reached.", 429, "AI_BUDGET_REACHED"));
    }
    req.aiUsageSummary = summary;
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = {
  requireAiEnabled,
  aiRateLimit,
  enforceAiInputSize,
  enforceAiBudget,
};
