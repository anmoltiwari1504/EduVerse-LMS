const AuditLog = require("../models/auditLog.model");
const AppError = require("../utils/AppError");
const { escapeRegex, parsePagination, pageMeta } = require("../utils/helpers");

// GET /admin/audit-logs?action=&resourceType=&actorId=&search=&from=&to=&page=&limit=
exports.listAuditLogs = async (req, res, next) => {
  try {
    const q = req.query;
    const paging = parsePagination(q, 25, 100);
    const filter = {};
    if (q.action) filter.action = new RegExp(`^${escapeRegex(String(q.action).trim())}`);
    if (q.resourceType) filter.resourceType = String(q.resourceType).trim();
    if (q.actorId) {
      if (!/^[a-f\d]{24}$/i.test(q.actorId)) throw new AppError("Invalid actor id", 400);
      filter.actorId = q.actorId;
    }
    if (q.search) {
      const rx = new RegExp(escapeRegex(String(q.search).trim()), "i");
      filter.$or = [{ summary: rx }, { actorName: rx }, { resourceId: rx }];
    }
    if (q.from || q.to) {
      filter.createdAt = {};
      if (q.from) {
        const d = new Date(q.from);
        if (Number.isNaN(d.getTime())) throw new AppError("Invalid from date", 400);
        filter.createdAt.$gte = d;
      }
      if (q.to) {
        const d = new Date(q.to);
        if (Number.isNaN(d.getTime())) throw new AppError("Invalid to date", 400);
        filter.createdAt.$lte = d;
      }
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit).lean(),
      AuditLog.countDocuments(filter),
    ]);
    res.status(200).json({ success: true, ...pageMeta(total, paging), logs });
  } catch (error) {
    next(error);
  }
};
