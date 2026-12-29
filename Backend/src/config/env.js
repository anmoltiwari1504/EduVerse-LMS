// Checks required environment variables once at startup. It names missing variables but never prints their values.
const logger = require("../utils/logger");

const REQUIRED = ["PORT", "MONGODB_CONN_URI", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"];
const MIN_SECRET_LENGTH = 32;

const validateEnv = () => {
  const missing = REQUIRED.filter((name) => !process.env[name] || !String(process.env[name]).trim());
  if (missing.length) {
    throw new Error(`Missing required environment variable(s): ${missing.join(", ")}`);
  }

  const mongoUri = String(process.env.MONGODB_CONN_URI).trim();
  if (!/^mongodb(\+srv)?:\/\//.test(mongoUri)) {
    throw new Error("Invalid MONGODB_CONN_URI: expected connection string to start with mongodb:// or mongodb+srv://");
  }

  for (const name of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"]) {
    if (process.env[name].length < MIN_SECRET_LENGTH) {
      logger.warn({ variable: name, minLength: MIN_SECRET_LENGTH }, "JWT secret is shorter than recommended; rotate it to a long random value");
    }
  }

  if (process.env.PAYMENT_TEST_FREE === "true") {
    logger.warn("PAYMENT_TEST_FREE is enabled. Remove it before going live.");
  }
  const missingSmtp = ["SMTP_HOST", "SMTP_USER", "SMTP_PASS"].filter(
    (name) => !process.env[name] || !String(process.env[name]).trim()
  );
  if (missingSmtp.length) {
    if (process.env.NODE_ENV === "production") {
      logger.error({ missing: missingSmtp }, "SMTP email variable(s) missing in production; transactional emails will fail.");
    } else {
      logger.warn({ missing: missingSmtp }, "SMTP is not fully configured; emails will be logged to console in development.");
    }
  }
  if (process.env.NODE_ENV === "production" && !process.env.CLIENT_URL) {
    logger.warn("CLIENT_URL is not set; CORS falls back to http://localhost:5173");
  }

  const aiEnabled = String(process.env.AI_ENABLED ?? "true").trim().toLowerCase() !== "false";
  const geminiKey = String(process.env.GEMINI_API_KEY || "").trim();
  if (aiEnabled && (!geminiKey || geminiKey.startsWith("replace-with"))) {
    logger.warn("GEMINI_API_KEY is not configured; AI features will return 503 while normal LMS features continue working.");
  }
};

module.exports = { validateEnv };
