// Checks required environment variables once at startup. It names missing variables but never prints their values.
const logger = require("../utils/logger");

const REQUIRED = ["PORT", "MONGODB_CONN_URI", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"];
const MIN_SECRET_LENGTH = 32;

const validateEnv = () => {
  const missing = REQUIRED.filter((name) => !process.env[name] || !String(process.env[name]).trim());
  if (missing.length) {
    throw new Error(`Missing required environment variable(s): ${missing.join(", ")}`);
  }

  for (const name of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"]) {
    if (process.env[name].length < MIN_SECRET_LENGTH) {
      logger.warn({ variable: name, minLength: MIN_SECRET_LENGTH }, "JWT secret is shorter than recommended; rotate it to a long random value");
    }
  }

  if (process.env.PAYMENT_TEST_FREE === "true") {
    logger.warn("PAYMENT_TEST_FREE is enabled. Remove it before going live.");
  }
  if (!process.env.RESEND_API_KEY || !String(process.env.RESEND_API_KEY).trim()) {
    if (process.env.NODE_ENV === "production") {
      logger.error("RESEND_API_KEY is missing in production; transactional emails will fail until set.");
    } else {
      logger.warn("RESEND_API_KEY is not set; emails will be logged to console in development.");
    }
  }
  if (process.env.NODE_ENV === "production" && !process.env.CLIENT_URL) {
    logger.warn("CLIENT_URL is not set; CORS falls back to http://localhost:5173");
  }
};

module.exports = { validateEnv };
