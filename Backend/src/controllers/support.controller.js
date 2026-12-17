// Student and instructor side of support tickets. A user can only ever see tickets they created.
const crypto = require("crypto");
const SupportTicket = require("../models/supportTicket.model");
const AppError = require("../utils/AppError");
const { notifyRole } = require("../services/notification.service");
const { assertId, parsePagination, pageMeta } = require("../utils/helpers");

const newTicketNo = () =>
  `TKT-${Date.now().toString(36).toUpperCase().slice(-5)}${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

const present = (t) => ({
  id: t._id,
  ticketNo: t.ticketNo,
  subject: t.subject,
  category: t.category,
  priority: t.priority,
  status: t.status,
  createdAt: t.createdAt,
  updatedAt: t.updatedAt,
  lastMessageAt: t.lastMessageAt || null,
  resolvedAt: t.resolvedAt || null,
  closedAt: t.closedAt || null,
  messages: (t.messages || []).map((m) => ({
    id: m._id,
    fromSupport: m.authorRole === "admin",
    body: m.body,
    createdAt: m.createdAt,
  })),
});

const ownTicket = async (req) => {
  assertId(req.params.id, "ticket id");
  const ticket = await SupportTicket.findOne({ _id: req.params.id, createdBy: req.user._id });
  if (!ticket) throw new AppError("Ticket not found", 404);
  return ticket;
};

const notifyAdmins = (ticket, title, message) =>
  notifyRole("admin", { type: "support_ticket", title, message, link: "/anmol/support" });

// POST /support/tickets
exports.createTicket = async (req, res, next) => {
  try {
    const { subject, category, priority, message } = req.body;
    const now = new Date();
    const ticket = await SupportTicket.create({
      ticketNo: newTicketNo(),
      createdBy: req.user._id,
      requesterRole: req.user.role,
      subject,
      category,
      priority,
      status: "open",
      messages: [{ authorId: req.user._id, authorRole: req.user.role, body: message, createdAt: now }],
      lastMessageAt: now,
    });
    notifyAdmins(ticket, `New support ticket ${ticket.ticketNo}`, subject);
    res.status(201).json({ success: true, message: "Ticket created. Our team will reply here.", ticket: present(ticket) });
  } catch (error) {
    next(error);
  }
};

// GET /support/tickets?status=&page=&limit=
exports.listMyTickets = async (req, res, next) => {
  try {
    const paging = parsePagination(req.query, 10);
    const filter = { createdBy: req.user._id };
    if (req.query.status) filter.status = req.query.status;
    const [tickets, total] = await Promise.all([
      SupportTicket.find(filter).sort({ updatedAt: -1 }).skip(paging.skip).limit(paging.limit).lean(),
      SupportTicket.countDocuments(filter),
    ]);
    res.status(200).json({ success: true, ...pageMeta(total, paging), tickets: tickets.map(present) });
  } catch (error) {
    next(error);
  }
};

// GET /support/tickets/:id
exports.getMyTicket = async (req, res, next) => {
  try {
    const ticket = await ownTicket(req);
    res.status(200).json({ success: true, ticket: present(ticket) });
  } catch (error) {
    next(error);
  }
};

// POST /support/tickets/:id/messages  { body }
exports.replyToMyTicket = async (req, res, next) => {
  try {
    const ticket = await ownTicket(req);
    if (ticket.status === "closed") throw new AppError("This ticket is closed. Open a new ticket for a new question.", 409);

    const now = new Date();
    ticket.messages.push({ authorId: req.user._id, authorRole: req.user.role, body: req.body.body, createdAt: now });
    ticket.lastMessageAt = now;
    if (ticket.status === "waiting_user") ticket.status = "in_progress";
    else if (ticket.status === "resolved") ticket.status = "open";
    await ticket.save();

    notifyAdmins(ticket, `Reply on ${ticket.ticketNo}`, ticket.subject);
    res.status(200).json({ success: true, message: "Reply sent", ticket: present(ticket) });
  } catch (error) {
    next(error);
  }
};

// POST /support/tickets/:id/close
exports.closeMyTicket = async (req, res, next) => {
  try {
    const ticket = await ownTicket(req);
    if (ticket.status === "closed") throw new AppError("Ticket is already closed", 409);
    ticket.status = "closed";
    ticket.closedAt = new Date();
    await ticket.save();
    res.status(200).json({ success: true, message: "Ticket closed", ticket: present(ticket) });
  } catch (error) {
    next(error);
  }
};
