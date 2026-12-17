const AuditLog = require("../models/auditLog.model");
const Course = require("../models/course.model");
const SupportTicket = require("../models/supportTicket.model");
const RefundRequest = require("../models/refundRequest.model");
const Announcement = require("../models/announcement.model");
const { announcementState } = require("./announcement.service");

const OPEN_TICKET = ["open", "in_progress", "waiting_user"];

// Operational overview shown on the admin dashboard. Every figure comes from the database.
const dashboardOperations = async (now = new Date()) => {
  const [recentAudit, published, drafts, suspended, ticketsOpen, ticketsInProgress, ticketsWaiting,
    ticketsUrgent, ticketsUnassigned, refunds, announcements] = await Promise.all([
    AuditLog.find().sort({ createdAt: -1 }).limit(8).lean(),
    Course.countDocuments({ isPublished: true }),
    Course.countDocuments({ isPublished: false, moderationStatus: "active" }),
    Course.countDocuments({ moderationStatus: "suspended" }),
    SupportTicket.countDocuments({ status: "open" }),
    SupportTicket.countDocuments({ status: "in_progress" }),
    SupportTicket.countDocuments({ status: "waiting_user" }),
    SupportTicket.countDocuments({ status: { $in: OPEN_TICKET }, priority: "urgent" }),
    SupportTicket.countDocuments({ status: { $in: OPEN_TICKET }, assignedTo: { $exists: false } }),
    RefundRequest.find().select("status amount settlement").lean(),
    Announcement.find({ status: "published" }).select("status publishAt expiresAt").lean(),
  ]);

  const sum = (rows) => Math.round(rows.reduce((s, r) => s + (Number(r.amount) || 0), 0) * 100) / 100;
  const requested = refunds.filter((r) => r.status === "requested");
  const approved = refunds.filter((r) => r.status === "approved");
  const states = announcements.map((a) => announcementState(a, now));

  return {
    recentActivity: recentAudit.map((l) => ({
      id: l._id, actor: l.actorName, action: l.action, summary: l.summary, createdAt: l.createdAt,
    })),
    moderation: { published, drafts, suspended },
    tickets: {
      open: ticketsOpen, inProgress: ticketsInProgress, waitingUser: ticketsWaiting,
      urgentOpen: ticketsUrgent, unassignedOpen: ticketsUnassigned,
    },
    refunds: {
      requested: requested.length,
      requestedAmount: sum(requested),
      approved: approved.length,
      approvedAmount: sum(approved),
      settlementRecorded: approved.filter((r) => r.settlement?.status === "recorded").length,
    },
    announcements: {
      live: states.filter((s) => s === "live").length,
      scheduled: states.filter((s) => s === "scheduled").length,
    },
  };
};

module.exports = { dashboardOperations };
