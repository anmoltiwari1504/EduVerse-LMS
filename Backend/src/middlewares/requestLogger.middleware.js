const crypto = require("crypto");
const logger = require("../utils/logger");

// Adds a request id (also returned as X-Request-Id) and logs one line per request.
// Only the path is logged, never the query string or body, so tokens and personal data stay out of logs.
const requestLogger = (req, res, next) => {
  const reqId = crypto.randomUUID();
  req.id = reqId;
  res.setHeader("X-Request-Id", reqId);
  const started = process.hrtime.bigint();

  res.on("finish", () => {
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    logger.info({ reqId, method: req.method, path: req.path, status: res.statusCode, ms: Math.round(ms) }, "request");
  });
  next();
};

module.exports = requestLogger;
