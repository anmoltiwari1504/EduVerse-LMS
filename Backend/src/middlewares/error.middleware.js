const logger = require("../utils/logger");

exports.errorHandler = (err, req, res, next) => {
  let status = err.status || 500;
  // only our own AppErrors carry a safe, user-facing message; anything else is an internal detail
  let message = err.status ? err.message : "Something went wrong. Please try again.";

  if (err.name === "CastError") {
    status = 400;
    message = `Invalid ${err.path || "value"}`;
  } else if (err.name === "ValidationError") {
    status = 400;
    message = Object.values(err.errors).map((e) => e.message).join(", ");
  } else if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0];
    message = field ? `${field} already exists` : "Duplicate value";
  } else if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Invalid JSON body";
  } else if (err.type === "entity.too.large") {
    status = 413;
    message = "Request body is too large";
  }

  // database not reachable (Atlas down, wrong credentials, network blocked, or mongoose buffering timeout):
  // answer quickly with a clear 503 instead of a generic 500 after a long hang
  const dbDown =
    err.name === "MongooseServerSelectionError" ||
    err.name === "MongoServerSelectionError" ||
    err.name === "MongoNetworkError" ||
    /buffering timed out|before initial connection|topology was destroyed|server selection/i.test(err.message || "");
  if (dbDown) {
    status = 503;
    message = "The service is temporarily unavailable. Please try again in a moment.";
  }

  // log unexpected crashes with the request id; deliberate AppErrors (e.g. 4xx, maintenance 503) are not errors
  if (status >= 500 && !err.status) {
    logger.error({ reqId: req.id, method: req.method, path: req.path, err: { name: err.name, message: err.message, stack: err.stack } }, "unhandled error");
  }

  const body = { success: false, message };
  if (err.code && typeof err.code === "string") body.code = err.code;

  res.status(status).json(body);
};
