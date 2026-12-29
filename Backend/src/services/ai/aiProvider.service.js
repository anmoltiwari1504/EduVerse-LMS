const AppError = require("../../utils/AppError");
const logger = require("../../utils/logger");
const { getAiConfig } = require("../../config/ai");
const { getOpenAIClient } = require("./openaiClient");
const { recordUsage } = require("./aiUsage.service");

const mapOpenAIError = (err) => {
  const status = err?.status || err?.response?.status;
  const code = err?.code || err?.error?.code || "";

  if (err?.name === "APIConnectionTimeoutError" || code === "ETIMEDOUT" || err?.name === "AbortError") {
    return {
      statusCode: 504,
      usageStatus: "timeout",
      code: "AI_TIMEOUT",
      message: "The AI service took too long to respond. Please try again.",
    };
  }
  if (status === 429) {
    if (code === "insufficient_quota" || err?.type === "insufficient_quota" || /quota|billing/i.test(err?.message || "")) {
      return {
        statusCode: 503,
        usageStatus: "failed",
        code: "AI_QUOTA_EXCEEDED",
        message: "Gemini API quota exceeded. Please check your Google AI Studio quota/billing.",
      };
    }
    return {
      statusCode: 429,
      usageStatus: "rate_limited",
      code: "AI_RATE_LIMITED",
      message: "AI service is currently busy. Please wait a moment and try again.",
    };
  }
  if (status === 401 || status === 403) {
    return {
      statusCode: 503,
      usageStatus: "failed",
      code: "AI_AUTH_ERROR",
      message: "AI service is temporarily unavailable due to configuration.",
    };
  }
  return {
    statusCode: 502,
    usageStatus: "failed",
    code: "AI_PROVIDER_ERROR",
    message: "AI service could not complete the request. Please try again.",
  };
};

const assertReady = () => {
  const cfg = getAiConfig();
  if (!cfg.enabled) {
    throw new AppError("AI features are currently disabled.", 503, "AI_DISABLED");
  }
  const client = getOpenAIClient();
  if (!client) {
    throw new AppError("AI service is not configured.", 503, "AI_NOT_CONFIGURED");
  }
  return { cfg, client };
};

const createChatCompletion = async ({
  userId,
  feature = "chat",
  messages,
  model,
  maxTokens,
  temperature = 0.4,
  responseFormat,
}) => {
  const { cfg, client } = assertReady();
  const chosenModel = model || cfg.chatModel;
  const chosenMaxTokens = Math.min(maxTokens || cfg.maxOutputTokens, cfg.maxOutputTokens);
  const startedAt = Date.now();

  try {
    const payload = {
      model: chosenModel,
      messages,
      max_tokens: chosenMaxTokens,
      temperature,
    };
    if (responseFormat) payload.response_format = responseFormat;

    const completion = await client.chat.completions.create(payload);
    const durationMs = Date.now() - startedAt;
    const inputTokens = completion.usage?.prompt_tokens || 0;
    const outputTokens = completion.usage?.completion_tokens || 0;
    const content = completion.choices?.[0]?.message?.content || "";

    await recordUsage({
      userId,
      feature,
      model: chosenModel,
      inputTokens,
      outputTokens,
      status: "success",
      durationMs,
    });

    logger.info(
      { feature, model: chosenModel, inputTokens, outputTokens, durationMs },
      "AI chat completion succeeded"
    );

    return {
      content,
      model: chosenModel,
      usage: { inputTokens, outputTokens },
      durationMs,
    };
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    const mapped = mapOpenAIError(err);

    await recordUsage({
      userId,
      feature,
      model: chosenModel,
      status: mapped.usageStatus,
      errorCode: mapped.code,
      durationMs,
    });

    logger.error(
      { feature, model: chosenModel, errorCode: mapped.code, status: err?.status, errMessage: err?.message, durationMs },
      "AI chat completion failed"
    );

    throw new AppError(mapped.message, mapped.statusCode, mapped.code);
  }
};

const createEmbedding = async ({ userId, feature = "embedding", input, model }) => {
  const { cfg, client } = assertReady();
  const chosenModel = model || cfg.embeddingModel;
  const startedAt = Date.now();

  try {
    const response = await client.embeddings.create({
      model: chosenModel,
      input,
    });
    const durationMs = Date.now() - startedAt;
    const inputTokens = response.usage?.prompt_tokens || 0;
    const vectors = (response.data || []).map((item) => item.embedding);

    await recordUsage({
      userId,
      feature,
      model: chosenModel,
      inputTokens,
      outputTokens: 0,
      status: "success",
      durationMs,
    });

    return {
      vectors,
      model: chosenModel,
      usage: { inputTokens, outputTokens: 0 },
      durationMs,
    };
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    const mapped = mapOpenAIError(err);

    await recordUsage({
      userId,
      feature,
      model: chosenModel,
      status: mapped.usageStatus,
      errorCode: mapped.code,
      durationMs,
    });

    logger.error(
      { feature, model: chosenModel, errorCode: mapped.code, status: err?.status, durationMs },
      "AI embedding request failed"
    );

    throw new AppError(mapped.message, mapped.statusCode, mapped.code);
  }
};

// Reusable high-level capability wrappers for Phases 2-6
const generateStructuredText = ({ userId, feature, systemPrompt, userPrompt, maxTokens, temperature = 0.3 }) =>
  createChatCompletion({
    userId,
    feature,
    maxTokens,
    temperature,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  });

const streamChatCompletion = async ({
  userId,
  feature = "chat",
  messages,
  model,
  maxTokens,
  temperature = 0.5,
  signal,
  onDelta,
}) => {
  const { cfg, client } = assertReady();
  const chosenModel = model || cfg.chatModel;
  const chosenMaxTokens = Math.min(maxTokens || cfg.maxOutputTokens, cfg.maxOutputTokens);
  const startedAt = Date.now();
  let fullContent = "";
  let inputTokens = 0;
  let outputTokens = 0;

  try {
    const stream = await client.chat.completions.create(
      {
        model: chosenModel,
        messages,
        max_tokens: chosenMaxTokens,
        temperature,
        stream: true,
        stream_options: { include_usage: true },
      },
      signal ? { signal } : undefined
    );

    for await (const chunk of stream) {
      if (signal?.aborted) break;
      const delta = chunk.choices?.[0]?.delta?.content || "";
      if (delta) {
        fullContent += delta;
        if (onDelta) onDelta(delta);
      }
      if (chunk.usage) {
        inputTokens = chunk.usage.prompt_tokens || inputTokens;
        outputTokens = chunk.usage.completion_tokens || outputTokens;
      }
    }

    const durationMs = Date.now() - startedAt;
    await recordUsage({
      userId,
      feature,
      model: chosenModel,
      inputTokens,
      outputTokens,
      status: "success",
      durationMs,
    });

    return {
      content: fullContent,
      model: chosenModel,
      usage: { inputTokens, outputTokens },
      durationMs,
    };
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    const mapped = mapOpenAIError(err);

    await recordUsage({
      userId,
      feature,
      model: chosenModel,
      inputTokens,
      outputTokens,
      status: mapped.usageStatus,
      errorCode: mapped.code,
      durationMs,
    });

    logger.error(
      { feature, model: chosenModel, errorCode: mapped.code, status: err?.status, errMessage: err?.message, durationMs },
      "AI streaming chat failed"
    );

    throw new AppError(mapped.message, mapped.statusCode, mapped.code);
  }
};

const getPublicAiStatus = () => {
  const cfg = getAiConfig();
  return {
    enabled: cfg.enabled,
    configured: cfg.configured,
    ready: cfg.enabled && cfg.configured,
    chatModel: cfg.chatModel,
    embeddingModel: cfg.embeddingModel,
    limits: {
      maxInputTokens: cfg.maxInputTokens,
      maxOutputTokens: cfg.maxOutputTokens,
      maxInputChars: cfg.maxInputChars,
      dailyUserRequestLimit: cfg.dailyUserRequestLimit,
    },
  };
};

module.exports = {
  createChatCompletion,
  streamChatCompletion,
  createEmbedding,
  generateStructuredText,
  getPublicAiStatus,
  mapOpenAIError,
};
