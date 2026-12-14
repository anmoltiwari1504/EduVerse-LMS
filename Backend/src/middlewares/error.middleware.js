exports.errorHandler = (err, req, res, next) => {
  let status = err.status || 500;
  let message = err.message || "Internal Server Error";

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
  }

  // only log unexpected crashes, not deliberate AppErrors (e.g. maintenance 503)
  if (status >= 500 && !err.status) console.error(err);

  const body = { success: false, message };
  if (err.code && typeof err.code === "string") body.code = err.code;

  res.status(status).json(body);
};
