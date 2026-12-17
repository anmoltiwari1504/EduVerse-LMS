const AppError = require("./AppError");

/*
  Small in-memory rate limiter (fixed window).
  Fine for a single server process; if you run several instances behind a load balancer,
  move this to Redis (e.g. rate-limit-redis).
*/
const buckets = new Map();

// returns { ok, retryAfter } - retryAfter in seconds
const hit = (key, max, windowMs) => {
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || b.reset <= now) {
    b = { count: 0, reset: now + windowMs };
    buckets.set(key, b);
  }
  b.count += 1;
  if (b.count > max) return { ok: false, retryAfter: Math.max(Math.ceil((b.reset - now) / 1000), 1) };
  return { ok: true, retryAfter: 0 };
};

// drop expired buckets so the map cannot grow forever
setInterval(() => {
  const now = Date.now();
  for (const [k, b] of buckets) if (b.reset <= now) buckets.delete(k);
}, 60 * 1000).unref();

// express middleware limiting by client IP
const limitByIp = (name, max, windowMs) => (req, res, next) => {
  const r = hit(`${name}:${req.ip}`, max, windowMs);
  if (!r.ok) {
    res.set("Retry-After", String(r.retryAfter));
    return next(new AppError("Too many requests. Please try again later.", 429, "RATE_LIMITED"));
  }
  next();
};

// same as limitByIp, but the key comes from keyOf(req), e.g. the email being logged into.
// Falls back to the IP when keyOf returns nothing, so a missing field can't skip the limit.
const limitBy = (name, max, windowMs, keyOf) => (req, res, next) => {
  let key = "";
  try { key = String(keyOf(req) || "").trim().toLowerCase(); } catch { key = ""; }
  const r = hit(`${name}:${key || req.ip}`, max, windowMs);
  if (!r.ok) {
    res.set("Retry-After", String(r.retryAfter));
    return next(new AppError("Too many requests. Please try again later.", 429, "RATE_LIMITED"));
  }
  next();
};

module.exports = { hit, limitByIp, limitBy };
