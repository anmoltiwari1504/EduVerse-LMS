const mongoose = require("mongoose");

// Support ticket raised by a student or instructor. Only the requester and admins can read it.
const SUPPORT_CATEGORIES = ["account", "courses", "payments", "technical", "content", "other"];
const SUPPORT_STATUSES = ["open", "in_progress", "waiting_user", "resolved", "closed"];
const SUPPORT_PRIORITIES = ["low", "normal", "high", "urgent"];

const messageSchema = new mongoose.Schema(
  {
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true },
    authorRole: { type: String, enum: ["student", "instructor", "admin"], required: true },
    body: { type: String, required: true, maxlength: 4000 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const supportTicketSchema = new mongoose.Schema(
  {
    ticketNo: { type: String, required: true, unique: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true, index: true },
    requesterRole: { type: String, enum: ["student", "instructor"], required: true },
    subject: { type: String, required: true, trim: true, maxlength: 150 },
    category: { type: String, enum: SUPPORT_CATEGORIES, default: "other" },
    priority: { type: String, enum: SUPPORT_PRIORITIES, default: "normal" },
    status: { type: String, enum: SUPPORT_STATUSES, default: "open" },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", index: true },
    messages: [messageSchema],
    lastMessageAt: { type: Date },
    resolvedAt: { type: Date },
    closedAt: { type: Date },
  },
  { timestamps: true }
);

supportTicketSchema.index({ status: 1, priority: -1, updatedAt: -1 });

module.exports = mongoose.model("SupportTicket", supportTicketSchema);
module.exports.SUPPORT_CATEGORIES = SUPPORT_CATEGORIES;
module.exports.SUPPORT_STATUSES = SUPPORT_STATUSES;
module.exports.SUPPORT_PRIORITIES = SUPPORT_PRIORITIES;
