const { z } = require("zod");

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const text = (min, max, label) =>
  z.string().trim()
    .min(min, `${label} must be at least ${min} characters`)
    .max(max, `${label} must be ${max} characters or fewer`);
const optionalText = (max, label) => z.string().trim().max(max, `${label} must be ${max} characters or fewer`).optional();
const dateOrNull = z.union([z.null(), z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Invalid date")]);

const SUPPORT_CATEGORIES = ["account", "courses", "payments", "technical", "content", "other"];
const SUPPORT_STATUSES = ["open", "in_progress", "waiting_user", "resolved", "closed"];
const SUPPORT_PRIORITIES = ["low", "normal", "high", "urgent"];

// ---- support tickets ----
exports.ticketCreate = z.object({
  subject: text(5, 150, "Subject"),
  category: z.enum(SUPPORT_CATEGORIES).default("other"),
  priority: z.enum(["low", "normal", "high"]).default("normal"),
  message: text(10, 4000, "Message"),
});
exports.ticketReply = z.object({ body: text(1, 4000, "Message") });
exports.adminTicketUpdate = z.object({
  status: z.enum(SUPPORT_STATUSES).optional(),
  priority: z.enum(SUPPORT_PRIORITIES).optional(),
  category: z.enum(SUPPORT_CATEGORIES).optional(),
  assignedTo: z.union([z.null(), objectId]).optional(),
}).strict().refine((b) => Object.keys(b).length > 0, "Nothing to update");

// ---- announcements ----
const ANN_AUDIENCES = ["all", "student", "instructor"];
exports.announcementCreate = z.object({
  title: text(3, 150, "Title"),
  body: text(3, 3000, "Message"),
  audience: z.enum(ANN_AUDIENCES).default("all"),
  status: z.enum(["draft", "published"]).default("draft"),
  publishAt: dateOrNull.optional(),
  expiresAt: dateOrNull.optional(),
});
exports.announcementUpdate = z.object({
  title: text(3, 150, "Title").optional(),
  body: text(3, 3000, "Message").optional(),
  audience: z.enum(ANN_AUDIENCES).optional(),
  publishAt: dateOrNull.optional(),
  expiresAt: dateOrNull.optional(),
}).strict().refine((b) => Object.keys(b).length > 0, "Nothing to update");
exports.announcementStatus = z.object({ status: z.enum(["draft", "published", "archived"]) });

// ---- refunds ----
exports.refundRequest = z.object({
  enrollmentId: objectId,
  reason: text(10, 1000, "Reason"),
});
exports.refundApprove = z.object({
  note: optionalText(1000, "Note"),
  override: z.boolean().optional(),
});
exports.refundReject = z.object({ note: text(5, 1000, "Reason") });
exports.refundSettlement = z.object({
  reference: text(3, 120, "Reference"),
  note: optionalText(500, "Note"),
});
