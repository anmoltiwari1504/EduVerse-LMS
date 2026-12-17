const AppError = require("../utils/AppError");

// Validates req.body with a Zod schema. On success the body is replaced by the parsed data (unknown keys dropped).
const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    const first = result.error.issues[0];
    return next(new AppError(first.message || "Invalid input", 400, "VALIDATION_ERROR"));
  }
  req.body = result.data;
  next();
};

// Validates req.query with a Zod schema. Parsed values go to req.validatedQuery (req.query is left untouched).
const validateQuery = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.query ?? {});
  if (!result.success) {
    const first = result.error.issues[0];
    return next(new AppError(first.message || "Invalid query", 400, "VALIDATION_ERROR"));
  }
  req.validatedQuery = result.data;
  next();
};

module.exports = { validateBody, validateQuery };
