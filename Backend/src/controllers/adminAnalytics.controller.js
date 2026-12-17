// Revenue analytics, platform reports and their CSV exports. Read-only.
const { sendCSV } = require("../utils/helpers");
const AppError = require("../utils/AppError");
const { parseRange, revenueReport, revenueTable, platformReport, REPORT_TYPES } = require("../services/reporting.service");

const DEFAULT_DAYS = { day: 30, month: 365 };

const granularityOf = (q) => {
  if (q.granularity === undefined || q.granularity === "day" || q.granularity === "month") return q.granularity || "day";
  throw new AppError("granularity must be day or month", 400);
};

const revenueArgs = (req) => {
  const granularity = granularityOf(req.query);
  const { from, to } = parseRange(req.query, { defaultDays: DEFAULT_DAYS[granularity], maxDays: granularity === "month" ? 732 : 366 });
  return {
    from, to, granularity,
    courseId: req.query.courseId || undefined,
    instructorId: req.query.instructorId || undefined,
  };
};

// GET /anmol/analytics/revenue?from=&to=&granularity=day|month&courseId=&instructorId=
exports.revenue = async (req, res, next) => {
  try {
    const report = await revenueReport(revenueArgs(req));
    res.status(200).json({ success: true, ...report });
  } catch (error) {
    next(error);
  }
};

// GET /anmol/analytics/revenue/export?type=series|courses|instructors&...
exports.revenueExport = async (req, res, next) => {
  try {
    const type = req.query.type || "series";
    if (!["series", "courses", "instructors"].includes(type)) throw new AppError("type must be series, courses or instructors", 400);
    const report = await revenueReport(revenueArgs(req));
    const table = revenueTable(report, type);
    const headers = table.columns.map((c) => c.label);
    const stamp = new Date().toISOString().slice(0, 10);
    sendCSV(res, `revenue-${type}-${stamp}.csv`, headers, table.rows.map((r) => table.columns.map((c) => r[c.key])));
  } catch (error) {
    next(error);
  }
};

// GET /anmol/reports?type=overview|users|courses|enrollments|performance|engagement|growth&from=&to=
const reportArgs = (req) => {
  const { from, to } = parseRange(req.query, { defaultDays: 365, maxDays: 732 });
  return { from, to };
};

exports.report = async (req, res, next) => {
  try {
    const type = req.query.type || "overview";
    const body = await platformReport(type, reportArgs(req));
    res.status(200).json({ success: true, types: REPORT_TYPES, ...body });
  } catch (error) {
    next(error);
  }
};

// GET /anmol/reports/export?type=...&from=&to=
exports.reportExport = async (req, res, next) => {
  try {
    const type = req.query.type || "overview";
    const body = await platformReport(type, reportArgs(req));
    const stamp = new Date().toISOString().slice(0, 10);
    sendCSV(
      res, `report-${type}-${stamp}.csv`,
      body.columns.map((c) => c.label),
      body.rows.map((r) => body.columns.map((c) => r[c.key]))
    );
  } catch (error) {
    next(error);
  }
};
