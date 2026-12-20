
const dns = require("node:dns");

// Fix Node.js DNS SRV resolution
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const dotenv = require("dotenv");
dotenv.config();

const logger = require("./src/utils/logger.js");
const { validateEnv } = require("./src/config/env.js");

// stop early with a clear message if a required variable is missing
try {
    validateEnv();
} catch (error) {
    logger.fatal({ message: error.message }, "Startup configuration error");
    process.exit(1);
}

const server = require("./src/config/app.js");
const connDB = require("./src/config/db.js");
const { verifySmtpOnStartup } = require("./src/utils/mailer.js");

const PORT = process.env.PORT || 1234;

const startServer = async () => {
  try {
    await connDB();

    // a single listen call; Render injects PORT and expects the app on 0.0.0.0
    server.listen(PORT, "0.0.0.0", () => {
      logger.info({ port: PORT, env: process.env.NODE_ENV || "development" }, "Server is running");
      // checks SMTP connection + login in the background and logs the outcome (no secrets)
      verifySmtpOnStartup();
    });
  } catch (error) {
    logger.fatal({ err: error.message }, "Application startup failed");
    process.exit(1);
  }
};

startServer();
