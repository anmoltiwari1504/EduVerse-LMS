const OpenAI = require("openai");
const { getAiConfig } = require("../../config/ai");

let cachedClient = null;
let cachedKey = "";

// Returns a singleton OpenAI-compatible client for Google Gemini using GEMINI_API_KEY, or null when unconfigured.
const getOpenAIClient = () => {
  const cfg = getAiConfig();
  if (!cfg.enabled || !cfg.configured) return null;

  if (!cachedClient || cachedKey !== cfg.apiKey) {
    cachedClient = new OpenAI({
      apiKey: cfg.apiKey,
      baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
      timeout: cfg.timeoutMs,
      maxRetries: 1,
    });
    cachedKey = cfg.apiKey;
  }
  return cachedClient;
};

const resetOpenAIClient = () => {
  cachedClient = null;
  cachedKey = "";
};

module.exports = { getOpenAIClient, resetOpenAIClient };
