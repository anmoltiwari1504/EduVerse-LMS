// Admin side of support tickets: triage, assignment, status and replies. Every change is audited.
// Message text is never written to the audit log, only the fact that a reply happened.
const SupportTicket = require("../models/supportTicket.model");
const Visiter = require("../models/Visiter.model");
const AppError = require("../utils/AppError");
const { recordAudit } = require("../utils/audit");
const { notifyUser } = require("../services/notification.service");
const { sendMail } = require("../utils/mailer");
const { assertId, parsePagination, pageMeta } = require("../utils/helpers");

const SUPPORT_REMINDER_MS = (Number(process.env.SUPPORT_REMINDER_MINUTES) || 100) * 60 * 1000;
const pendingReminders = new Map();

const scheduleUnrepliedReminder = (ticketId, adminMsgId, adminBody) => {
  const key = String(ticketId);
  if (pendingReminders.has(key)) {
    clearTimeout(pendingReminders.get(key));
  }

  const timer = setTimeout(async () => {
    pendingReminders.delete(key);
    try {
      const latest = await SupportTicket.findById(ticketId)
        .populate("createdBy", "firstname lastname usermail")
        .lean();
      if (!latest || ["closed", "resolved"].includes(latest.status)) return;

      const msgs = latest.messages || [];
      const lastMsg = msgs[msgs.length - 1];
      // Only email if the student has NOT replied since the admin's message
      if (!lastMsg || String(lastMsg._id) !== String(adminMsgId) || lastMsg.authorRole !== "admin") {
        return;
      }

      const user = latest.createdBy;
      if (!user?.usermail) return;

      const studentName = `${user.firstname || ""} ${user.lastname || ""}`.trim() || "Learner";
      const siteUrl = (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim();
      const link = `${siteUrl}${latest.requesterRole === "instructor" ? "/instructor/support" : "/student/support"}`;

      await sendMail({
        to: user.usermail,
        subject: `Reminder: Support reply on ${latest.ticketNo} (${latest.subject})`,
        text: [
          `Hi ${studentName},`,
          "",
          `Our support team replied to your ticket (${latest.ticketNo} — ${latest.subject}) and is waiting for your response:`,
          "",
          `"${adminBody}"`,
          "",
          `Reply here: ${link}`,
          "",
          "EduVerse Support Team",
        ].join("\n"),
      });
    } catch (err) {
      console.error("Support 100m reminder email failed:", err.message);
    }
  }, SUPPORT_REMINDER_MS);

  if (typeof timer.unref === "function") timer.unref();
  pendingReminders.set(key, timer);
};

const OPEN = ["open", "in_progress", "waiting_user"];
const STATUS_LABEL = { open: "open", in_progress: "in progress", waiting_user: "waiting for you", resolved: "resolved", closed: "closed" };

const personName = (p) => (p ? `${p.firstname || ""} ${p.lastname || ""}`.trim() : null);

const summary = (t) => ({
  id: t._id,
  ticketNo: t.ticketNo,
  subject: t.subject,
  category: t.category,
  priority: t.priority,
  status: t.status,
  requester: t.createdBy
    ? { id: t.createdBy._id, name: personName(t.createdBy), email: t.createdBy.usermail, role: t.requesterRole }
    : { id: null, name: "Deleted account", email: null, role: t.requesterRole },
  assignee: t.assignedTo ? { id: t.assignedTo._id, name: personName(t.assignedTo) } : null,
  messageCount: (t.messages || []).length,
  lastMessageAt: t.lastMessageAt || null,
  createdAt: t.createdAt,
  updatedAt: t.updatedAt,
  resolvedAt: t.resolvedAt || null,
  closedAt: t.closedAt || null,
});

const countBy = (filter) => SupportTicket.countDocuments(filter);

// GET /anmol/support/overview
exports.overview = async (req, res, next) => {
  try {
    const [open, inProgress, waiting, resolved, closed, urgentOpen, unassignedOpen, mine] = await Promise.all([
      countBy({ status: "open" }),
      countBy({ status: "in_progress" }),
      countBy({ status: "waiting_user" }),
      countBy({ status: "resolved" }),
      countBy({ status: "closed" }),
      countBy({ status: { $in: OPEN }, priority: "urgent" }),
      countBy({ status: { $in: OPEN }, assignedTo: { $exists: false } }),
      countBy({ status: { $in: OPEN }, assignedTo: req.user._id }),
    ]);
    res.status(200).json({
      success: true,
      overview: { open, inProgress, waiting, resolved, closed, urgentOpen, unassignedOpen, assignedToMe: mine },
    });
  } catch (error) {
    next(error);
  }
};

// GET /anmol/support/tickets?status=&priority=&category=&assigned=me|unassigned|<adminId>&search=&page=&limit=
exports.listTickets = async (req, res, next) => {
  try {
    const q = req.query;
    const paging = parsePagination(q, 20);
    const filter = {};
    if (q.status) filter.status = q.status;
    if (q.priority) filter.priority = q.priority;
    if (q.category) filter.category = q.category;
    if (q.assigned === "me") filter.assignedTo = req.user._id;
    else if (q.assigned === "unassigned") filter.assignedTo = { $exists: false };
    else if (q.assigned) filter.assignedTo = assertId(q.assigned, "admin id");
    if (q.search) {
      const rx = new RegExp(String(q.search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ ticketNo: rx }, { subject: rx }];
    }

    const [tickets, total, counts] = await Promise.all([
      SupportTicket.find(filter).sort({ updatedAt: -1 }).skip(paging.skip).limit(paging.limit)
        .populate("createdBy", "firstname lastname usermail")
        .populate("assignedTo", "firstname lastname")
        .lean(),
      SupportTicket.countDocuments(filter),
      Promise.all(["open", "in_progress", "waiting_user", "resolved", "closed"].map((s) => countBy({ status: s }))),
    ]);

    res.status(200).json({
      success: true,
      ...pageMeta(total, paging),
      counts: { open: counts[0], in_progress: counts[1], waiting_user: counts[2], resolved: counts[3], closed: counts[4] },
      tickets: tickets.map(summary),
    });
  } catch (error) {
    next(error);
  }
};

// GET /anmol/support/tickets/:id
exports.getTicket = async (req, res, next) => {
  try {
    assertId(req.params.id, "ticket id");
    const ticket = await SupportTicket.findById(req.params.id)
      .populate("createdBy", "firstname lastname usermail")
      .populate("assignedTo", "firstname lastname")
      .lean();
    if (!ticket) throw new AppError("Ticket not found", 404);

    const authorIds = [...new Set((ticket.messages || []).map((m) => String(m.authorId)))];
    const authors = authorIds.length ? await Visiter.find({ _id: { $in: authorIds } }).select("firstname lastname role").lean() : [];
    const byId = new Map(authors.map((a) => [String(a._id), a]));

    res.status(200).json({
      success: true,
      ticket: {
        ...summary(ticket),
        messages: (ticket.messages || []).map((m) => ({
          id: m._id,
          author: personName(byId.get(String(m.authorId))) || "Unknown",
          authorRole: m.authorRole,
          body: m.body,
          createdAt: m.createdAt,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /anmol/support/tickets/:id  { status?, priority?, category?, assignedTo? }
exports.updateTicket = async (req, res, next) => {
  try {
    assertId(req.params.id, "ticket id");
    const ticket = await SupportTicket.findById(req.params.id);
    if (!ticket) throw new AppError("Ticket not found", 404);
    const b = req.body;
    const now = new Date();

    if (b.assignedTo) {
      const admin = await Visiter.findOne({ _id: b.assignedTo, role: "admin", status: "active" }).select("_id").lean();
      if (!admin) throw new AppError("Assignee must be an active administrator", 400);
    }

    const changes = [];
    if (b.status !== undefined && b.status !== ticket.status) {
      changes.push({ action: "ticket.status_changed", from: ticket.status, to: b.status });
      ticket.status = b.status;
      if (b.status === "resolved") ticket.resolvedAt = now;
      if (b.status === "closed") ticket.closedAt = now;
    }
    if (b.priority !== undefined && b.priority !== ticket.priority) {
      changes.push({ action: "ticket.priority_changed", from: ticket.priority, to: b.priority });
      ticket.priority = b.priority;
    }
    if (b.category !== undefined && b.category !== ticket.category) {
      changes.push({ action: "ticket.category_changed", from: ticket.category, to: b.category });
      ticket.category = b.category;
    }
    if (b.assignedTo !== undefined) {
      const next = b.assignedTo || null;
      const current = ticket.assignedTo ? String(ticket.assignedTo) : null;
      if (next !== current) {
        changes.push({ action: "ticket.assigned", from: current, to: next });
        ticket.assignedTo = next || undefined;
      }
    }

    if (!changes.length) return res.status(200).json({ success: true, message: "No changes", ticket: { id: ticket._id, status: ticket.status } });

    await ticket.save();
    for (const c of changes) {
      await recordAudit(req, {
        action: c.action, resourceType: "support_ticket", resourceId: ticket._id,
        summary: `${ticket.ticketNo}: ${c.action.replace("ticket.", "").replace("_", " ")}`,
        details: { from: c.from, to: c.to },
      });
    }

    const statusChange = changes.find((c) => c.action === "ticket.status_changed");
    if (statusChange && ticket.createdBy) {
      notifyUser(ticket.createdBy, {
        type: "support_update",
        title: `Your ticket ${ticket.ticketNo} is ${STATUS_LABEL[ticket.status] || ticket.status}`,
        message: ticket.subject,
        link: ticket.requesterRole === "instructor" ? "/instructor/support" : "/student/support",
      });
    }

    res.status(200).json({ success: true, message: "Ticket updated", ticket: { id: ticket._id, status: ticket.status, priority: ticket.priority } });
  } catch (error) {
    next(error);
  }
};

// POST /anmol/support/tickets/:id/messages  { body }
exports.replyToTicket = async (req, res, next) => {
  try {
    assertId(req.params.id, "ticket id");
    const ticket = await SupportTicket.findById(req.params.id);
    if (!ticket) throw new AppError("Ticket not found", 404);
    if (ticket.status === "closed") throw new AppError("This ticket is closed. Reopen it before replying.", 409);

    const now = new Date();
    ticket.messages.push({ authorId: req.user._id, authorRole: "admin", body: req.body.body, createdAt: now });
    const adminMsg = ticket.messages[ticket.messages.length - 1];
    ticket.lastMessageAt = now;
    if (!ticket.assignedTo) ticket.assignedTo = req.user._id;
    if (ticket.status === "open" || ticket.status === "in_progress") ticket.status = "waiting_user";
    await ticket.save();

    scheduleUnrepliedReminder(ticket._id, adminMsg._id, req.body.body);

    await recordAudit(req, {
      action: "ticket.replied", resourceType: "support_ticket", resourceId: ticket._id,
      summary: `${ticket.ticketNo}: admin reply added`, details: { characters: req.body.body.length },
    });
    if (ticket.createdBy) {
      notifyUser(ticket.createdBy, {
        type: "support_update",
        title: `New reply on ticket ${ticket.ticketNo}`,
        message: ticket.subject,
        link: ticket.requesterRole === "instructor" ? "/instructor/support" : "/student/support",
      });
    }
    res.status(200).json({ success: true, message: "Reply sent", ticket: { id: ticket._id, status: ticket.status } });
  } catch (error) {
    next(error);
  }
};
