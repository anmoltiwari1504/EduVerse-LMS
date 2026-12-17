const AppError = require("./AppError");

const OBJECT_ID = /^[a-f\d]{24}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isObjectId = (v) => typeof v === "string" && OBJECT_ID.test(v);
const isEmail = (v) => typeof v === "string" && EMAIL.test(v.trim());

// throws 400 when the id is not a valid Mongo ObjectId
const assertId = (v, label = "id") => {
  if (!isObjectId(v)) throw new AppError(`Invalid ${label}`, 400);
  return v;
};

const escapeRegex = (s = "") => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const slugify = (s = "") =>
  String(s)
    .toLowerCase()
    .trim()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const pick = (obj = {}, keys = []) => {
  const out = {};
  for (const k of keys) {
    if (obj[k] !== undefined) out[k] = obj[k];
  }
  return out;
};

// ?page=2&limit=10  ->  { page, limit, skip }
const parsePagination = (query = {}, defaultLimit = 10, maxLimit = 100) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || defaultLimit, 1), maxLimit);
  return { page, limit, skip: (page - 1) * limit };
};

const pageMeta = (total, { page, limit }) => ({
  total,
  count: total,
  page,
  limit,
  pages: Math.max(Math.ceil(total / limit), 1)
});

// valid IANA timezone or fallback to server default
const safeTz = (tz) => {
  if (!tz) return undefined;
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: tz });
    return tz;
  } catch {
    return undefined;
  }
};

// YYYY-MM-DD for a date in the given timezone
const dayKey = (date = new Date(), tz) =>
  new Date(date).toLocaleDateString("en-CA", tz ? { timeZone: tz } : undefined);

// add `n` days to a YYYY-MM-DD key
const addDays = (key, n) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const startOfMonth = (offset = 0, from = new Date()) =>
  new Date(from.getFullYear(), from.getMonth() + offset, 1);

// percent change; returns 100 when growing from zero
const percentChange = (current, previous) => {
  if (!previous) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
};

const csvCell = (v) => {
  if (v === undefined || v === null) return "";
  const s = v instanceof Date ? v.toISOString() : String(v);
  // guard against spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

const toCSV = (headers, rows) =>
  [headers.join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\n");

const sendCSV = (res, filename, headers, rows) => {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.status(200).send(toCSV(headers, rows));
};

const getCookie = (req, name) => {
  const raw = req.headers.cookie;
  if (!raw) return undefined;
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return undefined;
};

module.exports = {
  isObjectId, isEmail, assertId, escapeRegex, slugify, pick, parsePagination, pageMeta,
  safeTz, dayKey, addDays, startOfMonth, percentChange, toCSV, sendCSV, getCookie
};
