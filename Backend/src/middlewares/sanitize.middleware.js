// NoSQL-injection guard. Removes keys that start with "$" or contain "." from body and query,
// because MongoDB treats them as operators or nested paths (e.g. {"usermail": {"$ne": null}}).
// Written by hand because express-mongo-sanitize mutates req.query, which is read-only in Express 5.

const MAX_DEPTH = 10;

const clean = (value, depth = 0) => {
  if (!value || typeof value !== "object" || depth > MAX_DEPTH) return value;
  if (Array.isArray(value)) return value.map((item) => clean(item, depth + 1));

  for (const key of Object.keys(value)) {
    if (key.startsWith("$") || key.includes(".")) {
      delete value[key];
      continue;
    }
    value[key] = clean(value[key], depth + 1);
  }
  return value;
};

const sanitizeRequest = (req, res, next) => {
  if (req.body) req.body = clean(req.body);

  // req.query is a getter in Express 5, so the cleaned copy is defined as an own property
  const query = clean({ ...req.query });
  Object.defineProperty(req, "query", { value: query, writable: true, configurable: true, enumerable: true });
  next();
};

module.exports = { sanitizeRequest, clean };
