// load .env BEFORE anything reads process.env
const dotenv = require('dotenv');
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

connDB();

server.listen(process.env.PORT, (err) => {
    if(!err){
        logger.info({ port: process.env.PORT }, "Server is running");
    }else{
        logger.fatal({ err: err.message }, "Server connection failed");
    }
})
