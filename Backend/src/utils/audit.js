const AuditLog = require("../models/auditLog.model");

// Writes one audit entry for the signed-in admin. Awaited by callers so a failed write fails the request.
const recordAudit = (req, { action, resourceType, resourceId = "", summary = "", details = {} }) =>
  AuditLog.create({
    actorId: req.user._id,
    actorName: req.user.name || req.user.usermail || "",
    action,
    resourceType,
    resourceId: resourceId ? String(resourceId) : "",
    summary,
    details,
    ip: req.ip || "",
  });

// Shallow diff of two plain objects, for before/after audit details.
const diffFields = (before, after, keys) => {
  const changes = {};
  for (const k of keys) {
    const a = before[k] instanceof Date ? before[k].toISOString() : before[k];
    const b = after[k] instanceof Date ? after[k].toISOString() : after[k];
    if (String(a ?? "") !== String(b ?? "")) changes[k] = { from: a ?? null, to: b ?? null };
  }
  return changes;
};

module.exports = { recordAudit, diffFields };
