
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

const PORT = process.env.PORT || 1234;

<<<<<<< HEAD
server.listen(process.env.PORT, (err) => {
    if(!err){
        logger.info({ port: process.env.PORT }, "Server is running");
    }else{
        logger.fatal({ err: err.message }, "Server connection failed");
    }
})
=======
const startServer = async () => {
  try {
    await connDB();

    server.listen(PORT, () => {
      console.log(`Server is running on ${PORT}`);
    });

  } catch (error) {
    console.error("Application startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
>>>>>>> cca1939 (API Changes)
