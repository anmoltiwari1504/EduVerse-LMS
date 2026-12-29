const asyncHandler = require("../middlewares/asyncHandler");
const aiTutor = require("../services/ai/aiTutor.service");

exports.listConversations = asyncHandler(async (req, res) => {
  const conversations = await aiTutor.listConversations(req.user._id);
  res.status(200).json({ success: true, conversations });
});

exports.createConversation = asyncHandler(async (req, res) => {
  const conversation = await aiTutor.createConversation(req.user._id, req.body);
  res.status(201).json({ success: true, conversation });
});

exports.getConversation = asyncHandler(async (req, res) => {
  const conversation = await aiTutor.getConversation(req.user._id, req.params.id);
  res.status(200).json({ success: true, conversation });
});

exports.renameConversation = asyncHandler(async (req, res) => {
  const conversation = await aiTutor.renameConversation(req.user._id, req.params.id, req.body.title);
  res.status(200).json({ success: true, conversation });
});

exports.deleteConversation = asyncHandler(async (req, res) => {
  const result = await aiTutor.deleteConversation(req.user._id, req.params.id);
  res.status(200).json({ success: true, ...result });
});

exports.sendMessage = asyncHandler(async (req, res) => {
  const wantsStream =
    req.body.stream !== false &&
    (req.headers.accept || "").includes("text/event-stream");

  if (!wantsStream) {
    const data = await aiTutor.sendMessage(req.user._id, req.params.id, req.body, req.user);
    return res.status(200).json({ success: true, ...data });
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const controller = new AbortController();
  let clientClosed = false;
  req.on("close", () => {
    clientClosed = true;
    controller.abort();
  });

  const sendEvent = (event, payload) => {
    if (clientClosed || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    const data = await aiTutor.streamMessage(req.user._id, req.params.id, req.body, {
      signal: controller.signal,
      onDelta: (delta) => sendEvent("chunk", { delta }),
      user: req.user,
    });
    sendEvent("done", { success: true, ...data });
    if (!res.writableEnded) res.end();
  } catch (err) {
    if (!clientClosed) {
      sendEvent("error", {
        message: err?.message || "Failed to generate AI response",
        code: err?.code || "AI_STREAM_ERROR",
      });
      if (!res.writableEnded) res.end();
    }
  }
});
