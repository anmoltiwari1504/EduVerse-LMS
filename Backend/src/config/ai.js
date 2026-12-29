// Centralized AI configuration read from environment variables. Never exposes secrets.
const toInt = (val, fallback) => {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
};

const toFloat = (val, fallback) => {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

const getAiConfig = () => {
  const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
  const enabledFlag = String(process.env.AI_ENABLED ?? "true").trim().toLowerCase();
  const enabled = enabledFlag !== "false" && enabledFlag !== "0";

  return {
    enabled,
    configured: Boolean(apiKey && !apiKey.startsWith("replace-with")),
    apiKey,
    chatModel: String(process.env.GEMINI_CHAT_MODEL || "gemini-3.5-flash-lite").trim(),
    embeddingModel: String(process.env.GEMINI_EMBEDDING_MODEL || "text-embedding-004").trim(),
    maxInputTokens: toInt(process.env.AI_MAX_INPUT_TOKENS, 4000),
    maxOutputTokens: toInt(process.env.AI_MAX_OUTPUT_TOKENS, 1200),
    maxInputChars: toInt(process.env.AI_MAX_INPUT_CHARS, 12000),
    timeoutMs: toInt(process.env.AI_REQUEST_TIMEOUT_MS, 30000),
    rateLimitMax: toInt(process.env.AI_RATE_LIMIT_MAX, 20),
    rateLimitWindowMs: toInt(process.env.AI_RATE_LIMIT_WINDOW_MS, 60000),
    dailyUserRequestLimit: toInt(process.env.AI_DAILY_USER_LIMIT, 50),
    monthlyBudgetUsd: toFloat(process.env.AI_MONTHLY_BUDGET_USD, 25),
  };
};

module.exports = { getAiConfig };
