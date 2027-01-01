const { z } = require("zod");
const { pageContent, TEMPLATE_NAMES } = require("../services/smartbook.content");

const HEX = /^#[0-9a-f]{6}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const objectId = z.string({ error: "Invalid id" }).regex(/^[a-f\d]{24}$/i, "Invalid id");
const trimmedTitle = (max, label) =>
  z.string({ error: `${label} is required` }).trim().min(1, `${label} cannot be empty`).max(max, `${label} is too long (max ${max} characters)`);

// ---- notebooks ----
const notebookCreate = z.strictObject({
  title: trimmedTitle(120, "Title"),
  description: z.string().trim().max(500).optional().default(""),
  coverColor: z.string().regex(HEX, "Cover colour must be a hex colour").optional().default("#4f46e5"),
  template: z.enum(TEMPLATE_NAMES, { error: "Unknown template" }).optional().default("blank"),
});

const notebookUpdate = z
  .strictObject({
    title: trimmedTitle(120, "Title").optional(),
    description: z.string().trim().max(500).optional(),
    coverColor: z.string().regex(HEX, "Cover colour must be a hex colour").optional(),
    archived: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

// ---- pages ----
const pageCreate = z.strictObject({ title: trimmedTitle(200, "Page title").optional().default("Untitled page") });
const pageRename = z.strictObject({ title: trimmedTitle(200, "Page title") });
const pageOrder = z.strictObject({ pageIds: z.array(objectId).min(1).max(500) });
const pageContentSave = z.strictObject({
  content: pageContent,
  baseRevision: z.number({ error: "baseRevision is required" }).int().min(0),
});

// ---- task lists and tasks ----
const taskListCreate = z.strictObject({
  name: trimmedTitle(80, "List name"),
  kind: z.enum(["subject", "course", "project", "goal", "personal"]).optional().default("personal"),
  color: z.string().regex(HEX, "Colour must be a hex colour").optional().default("#4f46e5"),
});
const taskListUpdate = z
  .strictObject({
    name: trimmedTitle(80, "List name").optional(),
    kind: z.enum(["subject", "course", "project", "goal", "personal"]).optional(),
    color: z.string().regex(HEX, "Colour must be a hex colour").optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

const dateOrNull = z
  .union([z.iso.datetime(), z.null()], { error: "Dates must be ISO date-times" })
  .optional()
  .transform((v) => (v ? new Date(v) : v));

const taskCreate = z.strictObject({
  listId: objectId,
  title: trimmedTitle(200, "Title"),
  description: z.string().trim().max(2000).optional().default(""),
  priority: z.enum(["low", "medium", "high"]).optional().default("medium"),
  dueDate: dateOrNull,
  category: z.string().trim().max(80).optional().default(""),
  reminderAt: dateOrNull,
});
const taskUpdate = z
  .strictObject({
    listId: objectId.optional(),
    title: trimmedTitle(200, "Title").optional(),
    description: z.string().trim().max(2000).optional(),
    priority: z.enum(["low", "medium", "high"]).optional(),
    dueDate: dateOrNull,
    category: z.string().trim().max(80).optional(),
    reminderAt: dateOrNull,
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");
const taskStatus = z.strictObject({ status: z.enum(["pending", "completed"], { error: "status must be pending or completed" }) });

const taskQuery = z.strictObject({
  listId: objectId.optional(),
  status: z.enum(["pending", "completed"]).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  overdue: z.enum(["true", "false"]).optional(),
  sort: z.enum(["due", "priority", "created"]).optional().default("due"),
});

// ---- planner ----
const planDate = z.string().regex(DATE, "Date must be YYYY-MM-DD");
const planCreate = z.strictObject({
  date: planDate,
  title: trimmedTitle(200, "Title"),
  subject: z.string().trim().max(80).optional().default(""),
  plannedMinutes: z.number().int().min(0).max(1440).optional().default(0),
});
const planUpdate = z
  .strictObject({
    date: planDate.optional(),
    title: trimmedTitle(200, "Title").optional(),
    subject: z.string().trim().max(80).optional(),
    plannedMinutes: z.number().int().min(0).max(1440).optional(),
    doneMinutes: z.number().int().min(0).max(1440).optional(),
    done: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");
const planRange = z.strictObject({ from: planDate, to: planDate });
// tz = minutes east of UTC for the student's timezone (IST = 330); day boundaries follow it
const planStatsQuery = planRange.extend({ tz: z.coerce.number().int().min(-840).max(840).optional().default(0) });

// ---- preferences ----
const preferencesUpdate = z
  .strictObject({
    theme: z.enum(["dark", "light"]).optional(),
    fontFamily: z.enum(["sans", "serif", "mono"]).optional(),
    fontSize: z.union([z.literal(14), z.literal(16), z.literal(18), z.literal(20)]).optional(),
    pageBackground: z.enum(["cream", "white", "midnight"]).optional(),
    textColor: z.string().regex(HEX).optional(),
    highlightColor: z.string().regex(HEX).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

module.exports = {
  objectId,
  notebookCreate, notebookUpdate,
  pageCreate, pageRename, pageOrder, pageContentSave,
  taskListCreate, taskListUpdate,
  taskCreate, taskUpdate, taskStatus, taskQuery,
  planCreate, planUpdate, planRange, planStatsQuery,
  preferencesUpdate,
};
