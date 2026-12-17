const pino = require("pino");

// JSON logs. Secrets and credentials are redacted if they ever end up in a logged object.
const logger = pino({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === "production" ? "info" : "debug"),
  redact: {
    paths: [
      "password", "*.password", "token", "*.token",
      "authorization", "*.authorization", "headers.authorization", "headers.cookie",
      "req.headers.authorization", "req.headers.cookie",
    ],
    censor: "[redacted]",
  },
});

module.exports = logger;
