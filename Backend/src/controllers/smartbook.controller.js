const SmartbookNotebook = require("../models/smartbookNotebook.model");
const SmartbookPage = require("../models/smartbookPage.model");
const SmartbookTaskList = require("../models/smartbookTaskList.model");
const SmartbookTask = require("../models/smartbookTask.model");
const SmartbookPlanEntry = require("../models/smartbookPlanEntry.model");
const SmartbookPreference = require("../models/smartbookPreference.model");
const AppError = require("../utils/AppError");
const { assertId } = require("../utils/helpers");
const svc = require("../services/smartbook.service");

const DEFAULT_PREFS = {
  theme: "dark", fontFamily: "sans", fontSize: 16, pageBackground: "cream", textColor: "#1f2937", highlightColor: "#fef08a",
};

const pageSummary = (p) => ({ id: p._id, title: p.title, order: p.order, revision: p.revision, updatedAt: p.updatedAt });
const notebookPayload = (nb, pageCount) => ({
  id: nb._id, title: nb.title, description: nb.description, coverColor: nb.coverColor,
  template: nb.template, archived: nb.archived, archivedAt: nb.archivedAt,
  createdAt: nb.createdAt, updatedAt: nb.updatedAt, ...(pageCount !== undefined ? { pageCount } : {}),
});
const taskPayload = (t) => ({
  id: t._id, listId: t.listId, title: t.title, description: t.description, status: t.status, priority: t.priority,
  dueDate: t.dueDate, category: t.category, reminderAt: t.reminderAt, completedAt: t.completedAt,
  createdAt: t.createdAt, updatedAt: t.updatedAt,
});
const listPayload = (l, pending = 0, total = 0) => ({ id: l._id, name: l.name, kind: l.kind, color: l.color, pendingCount: pending, totalCount: total });
const planPayload = (e) => ({
  id: e._id, date: e.date, title: e.title, subject: e.subject, plannedMinutes: e.plannedMinutes,
  doneMinutes: e.doneMinutes, done: e.done, updatedAt: e.updatedAt,
});

// ================= NOTEBOOKS =================
// GET /smartbook/notebooks?archived=true|false
exports.listNotebooks = async (req, res, next) => {
  try {
    const archived = req.query.archived === "true";
    const notebooks = await SmartbookNotebook.find({ userId: req.user._id, archived }).sort({ updatedAt: -1 }).lean();
    const counts = await SmartbookPage.aggregate([
      { $match: { userId: req.user._id, notebookId: { $in: notebooks.map((n) => n._id) } } },
      { $group: { _id: "$notebookId", n: { $sum: 1 } } },
    ]);
    const byId = new Map(counts.map((c) => [String(c._id), c.n]));
    res.status(200).json({ success: true, notebooks: notebooks.map((n) => notebookPayload(n, byId.get(String(n._id)) || 0)) });
  } catch (error) {
    next(error);
  }
};

// POST /smartbook/notebooks { title, description, coverColor, template }
exports.createNotebook = async (req, res, next) => {
  try {
    const nb = await SmartbookNotebook.create({ userId: req.user._id, ...req.body });
    const page = await svc.createTemplatePages(req.user._id, nb._id, nb.template, "Page 1");
    res.status(201).json({ success: true, notebook: notebookPayload(nb, 1), pages: [pageSummary(page)] });
  } catch (error) {
    next(error);
  }
};

// GET /smartbook/notebooks/:id
exports.getNotebook = async (req, res, next) => {
  try {
    assertId(req.params.id, "notebook id");
    const nb = await svc.ownNotebook(req.user._id, req.params.id);
    const pages = await SmartbookPage.find({ notebookId: nb._id, userId: req.user._id }).sort({ order: 1 }).lean();
    res.status(200).json({ success: true, notebook: notebookPayload(nb, pages.length), pages: pages.map(pageSummary) });
  } catch (error) {
    next(error);
  }
};

// PATCH /smartbook/notebooks/:id  (title, description, coverColor, archived = archive / restore)
exports.updateNotebook = async (req, res, next) => {
  try {
    assertId(req.params.id, "notebook id");
    const update = { ...req.body };
    if (typeof update.archived === "boolean") {
      update.archivedAt = update.archived ? new Date() : null;
    }
    const nb = await SmartbookNotebook.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: update },
      { new: true, runValidators: true }
    );
    if (!nb) throw new AppError("Notebook not found", 404, "NOT_FOUND");
    res.status(200).json({ success: true, notebook: notebookPayload(nb) });
  } catch (error) {
    next(error);
  }
};

// DELETE /smartbook/notebooks/:id  (the client asks the user to confirm first)
exports.deleteNotebook = async (req, res, next) => {
  try {
    assertId(req.params.id, "notebook id");
    await svc.ownNotebook(req.user._id, req.params.id);
    await SmartbookPage.deleteMany({ notebookId: req.params.id, userId: req.user._id });
    await SmartbookNotebook.deleteOne({ _id: req.params.id, userId: req.user._id });
    res.status(200).json({ success: true, message: "Notebook deleted" });
  } catch (error) {
    next(error);
  }
};

// ================= PAGES =================
// POST /smartbook/notebooks/:id/pages { title }
exports.createPage = async (req, res, next) => {
  try {
    assertId(req.params.id, "notebook id");
    await svc.ownNotebook(req.user._id, req.params.id);
    const last = await SmartbookPage.findOne({ notebookId: req.params.id, userId: req.user._id }).sort({ order: -1 }).select("order").lean();
    const page = await SmartbookPage.create({
      userId: req.user._id,
      notebookId: req.params.id,
      title: req.body.title,
      order: last ? last.order + 1 : 0,
      content: { version: 1, blocks: [{ type: "paragraph", content: [] }] },
    });
    res.status(201).json({ success: true, page: pageSummary(page) });
  } catch (error) {
    next(error);
  }
};

// PATCH /smartbook/notebooks/:id/pages/order { pageIds }
exports.reorderPages = async (req, res, next) => {
  try {
    assertId(req.params.id, "notebook id");
    await svc.ownNotebook(req.user._id, req.params.id);
    const pages = await SmartbookPage.find({ notebookId: req.params.id, userId: req.user._id }).select("_id").lean();
    const owned = new Set(pages.map((p) => String(p._id)));
    const ids = req.body.pageIds;
    const unique = new Set(ids);
    if (unique.size !== ids.length || ids.length !== owned.size || ids.some((id) => !owned.has(id))) {
      throw new AppError("pageIds must list every page of this notebook exactly once", 400, "VALIDATION_ERROR");
    }
    await SmartbookPage.bulkWrite(
      ids.map((id, index) => ({
        updateOne: { filter: { _id: id, userId: req.user._id, notebookId: req.params.id }, update: { $set: { order: index } } },
      }))
    );
    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
};

// GET /smartbook/pages/:pageId
exports.getPage = async (req, res, next) => {
  try {
    assertId(req.params.pageId, "page id");
    const page = await svc.ownPage(req.user._id, req.params.pageId);
    res.status(200).json({ success: true, page: { ...pageSummary(page), notebookId: page.notebookId, content: page.content } });
  } catch (error) {
    next(error);
  }
};

// PATCH /smartbook/pages/:pageId { title }
exports.renamePage = async (req, res, next) => {
  try {
    assertId(req.params.pageId, "page id");
    const page = await SmartbookPage.findOneAndUpdate(
      { _id: req.params.pageId, userId: req.user._id },
      { $set: { title: req.body.title } },
      { new: true }
    );
    if (!page) throw new AppError("Page not found", 404, "NOT_FOUND");
    res.status(200).json({ success: true, page: pageSummary(page) });
  } catch (error) {
    next(error);
  }
};

// DELETE /smartbook/pages/:pageId
exports.deletePage = async (req, res, next) => {
  try {
    assertId(req.params.pageId, "page id");
    const page = await svc.ownPage(req.user._id, req.params.pageId);
    await SmartbookPage.deleteOne({ _id: page._id, userId: req.user._id });
    res.status(200).json({ success: true, message: "Page deleted" });
  } catch (error) {
    next(error);
  }
};

// PUT /smartbook/pages/:pageId/content { content, baseRevision }
// Saves only if baseRevision matches the stored revision. Otherwise returns 409 with the current revision,
// so an older copy (another device or tab) can never silently overwrite newer content.
exports.savePageContent = async (req, res, next) => {
  try {
    assertId(req.params.pageId, "page id");
    const { content, baseRevision } = req.body;
    const page = await SmartbookPage.findOneAndUpdate(
      { _id: req.params.pageId, userId: req.user._id, revision: baseRevision },
      { $set: { content }, $inc: { revision: 1 } },
      { new: true }
    );
    if (page) {
      return res.status(200).json({ success: true, revision: page.revision, updatedAt: page.updatedAt });
    }
    const existing = await svc.ownPage(req.user._id, req.params.pageId);
    return res.status(409).json({
      success: false,
      code: "REVISION_CONFLICT",
      message: "This page was changed somewhere else. Reload to see the latest version.",
      currentRevision: existing.revision,
    });
  } catch (error) {
    next(error);
  }
};

// ================= TASK LISTS =================
exports.listTaskLists = async (req, res, next) => {
  try {
    const lists = await SmartbookTaskList.find({ userId: req.user._id }).sort({ createdAt: 1 }).lean();
    const counts = await SmartbookTask.aggregate([
      { $match: { userId: req.user._id } },
      { $group: { _id: "$listId", total: { $sum: 1 }, pending: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] } } } },
    ]);
    const byId = new Map(counts.map((c) => [String(c._id), c]));
    res.status(200).json({
      success: true,
      lists: lists.map((l) => {
        const c = byId.get(String(l._id)) || {};
        return listPayload(l, c.pending || 0, c.total || 0);
      }),
    });
  } catch (error) {
    next(error);
  }
};

exports.createTaskList = async (req, res, next) => {
  try {
    const list = await SmartbookTaskList.create({ userId: req.user._id, ...req.body });
    res.status(201).json({ success: true, list: listPayload(list) });
  } catch (error) {
    next(error);
  }
};

exports.updateTaskList = async (req, res, next) => {
  try {
    assertId(req.params.id, "list id");
    const list = await SmartbookTaskList.findOneAndUpdate({ _id: req.params.id, userId: req.user._id }, { $set: req.body }, { new: true, runValidators: true });
    if (!list) throw new AppError("Task list not found", 404, "NOT_FOUND");
    res.status(200).json({ success: true, list: listPayload(list) });
  } catch (error) {
    next(error);
  }
};

exports.deleteTaskList = async (req, res, next) => {
  try {
    assertId(req.params.id, "list id");
    await svc.ownList(req.user._id, req.params.id);
    await SmartbookTask.deleteMany({ listId: req.params.id, userId: req.user._id });
    await SmartbookTaskList.deleteOne({ _id: req.params.id, userId: req.user._id });
    res.status(200).json({ success: true, message: "Task list deleted" });
  } catch (error) {
    next(error);
  }
};

// ================= TASKS =================
// GET /smartbook/tasks?listId&status&priority&overdue&sort
exports.listTasks = async (req, res, next) => {
  try {
    const userId = req.user._id;
    await svc.dispatchDueReminders(userId).catch((err) => console.error("reminder dispatch failed:", err.message));
    const q = req.validatedQuery;
    const filter = { userId };
    if (q.listId) filter.listId = q.listId;
    if (q.status) filter.status = q.status;
    if (q.priority) filter.priority = q.priority;
    if (q.overdue === "true") Object.assign(filter, { status: "pending", dueDate: { $lt: new Date() } });
    const tasks = await SmartbookTask.find(filter).limit(500).lean();
    res.status(200).json({ success: true, tasks: svc.sortTasks(tasks, q.sort || "due").map(taskPayload) });
  } catch (error) {
    next(error);
  }
};

exports.createTask = async (req, res, next) => {
  try {
    await svc.ownList(req.user._id, req.body.listId);
    const task = await SmartbookTask.create({ userId: req.user._id, ...req.body });
    res.status(201).json({ success: true, task: taskPayload(task) });
  } catch (error) {
    next(error);
  }
};

exports.updateTask = async (req, res, next) => {
  try {
    assertId(req.params.id, "task id");
    if (req.body.listId) await svc.ownList(req.user._id, req.body.listId);
    const update = { ...req.body };
    // a changed reminder time must fire again
    if (req.body.reminderAt !== undefined) update.reminderSentAt = null;
    const task = await SmartbookTask.findOneAndUpdate({ _id: req.params.id, userId: req.user._id }, { $set: update }, { new: true, runValidators: true });
    if (!task) throw new AppError("Task not found", 404, "NOT_FOUND");
    res.status(200).json({ success: true, task: taskPayload(task) });
  } catch (error) {
    next(error);
  }
};

// PATCH /smartbook/tasks/:id/status { status: pending | completed }
exports.setTaskStatus = async (req, res, next) => {
  try {
    assertId(req.params.id, "task id");
    const completed = req.body.status === "completed";
    const task = await SmartbookTask.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: { status: req.body.status, completedAt: completed ? new Date() : null } },
      { new: true }
    );
    if (!task) throw new AppError("Task not found", 404, "NOT_FOUND");
    res.status(200).json({ success: true, task: taskPayload(task) });
  } catch (error) {
    next(error);
  }
};

exports.deleteTask = async (req, res, next) => {
  try {
    assertId(req.params.id, "task id");
    const task = await svc.ownTask(req.user._id, req.params.id);
    await SmartbookTask.deleteOne({ _id: task._id, userId: req.user._id });
    res.status(200).json({ success: true, message: "Task deleted" });
  } catch (error) {
    next(error);
  }
};

// GET /smartbook/tasks/summary
exports.taskSummary = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const now = new Date();
    const soon = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const [counts] = await SmartbookTask.aggregate([
      { $match: { userId } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
          overdue: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "pending"] }, { $lt: ["$dueDate", now] }] }, 1, 0] } },
          dueNextSevenDays: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "pending"] }, { $gte: ["$dueDate", now] }, { $lte: ["$dueDate", soon] }] }, 1, 0] } },
        },
      },
    ]);
    const total = counts?.total || 0;
    const completed = counts?.completed || 0;
    res.status(200).json({
      success: true,
      summary: {
        total,
        completed,
        pending: total - completed,
        overdue: counts?.overdue || 0,
        dueNextSevenDays: counts?.dueNextSevenDays || 0,
        completionRate: total ? Math.round((completed / total) * 100) : 0,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ================= PLANNER =================
// GET /smartbook/planner?from=YYYY-MM-DD&to=YYYY-MM-DD
exports.listPlan = async (req, res, next) => {
  try {
    const { from, to } = req.validatedQuery;
    const entries = await SmartbookPlanEntry.find({ userId: req.user._id, date: { $gte: from, $lte: to } }).sort({ date: 1, createdAt: 1 }).lean();
    res.status(200).json({ success: true, entries: entries.map(planPayload) });
  } catch (error) {
    next(error);
  }
};

exports.createPlan = async (req, res, next) => {
  try {
    const entry = await SmartbookPlanEntry.create({ userId: req.user._id, ...req.body });
    res.status(201).json({ success: true, entry: planPayload(entry) });
  } catch (error) {
    next(error);
  }
};

exports.updatePlan = async (req, res, next) => {
  try {
    assertId(req.params.id, "planner id");
    const update = { ...req.body };
    // ticking an item done counts its planned minutes unless the user sets doneMinutes explicitly
    if (update.done === true && update.doneMinutes === undefined) {
      const current = await svc.ownPlanEntry(req.user._id, req.params.id);
      update.doneMinutes = current.plannedMinutes;
    }
    if (update.done === false && update.doneMinutes === undefined) update.doneMinutes = 0;
    const entry = await SmartbookPlanEntry.findOneAndUpdate({ _id: req.params.id, userId: req.user._id }, { $set: update }, { new: true, runValidators: true });
    if (!entry) throw new AppError("Planner entry not found", 404, "NOT_FOUND");
    res.status(200).json({ success: true, entry: planPayload(entry) });
  } catch (error) {
    next(error);
  }
};

exports.deletePlan = async (req, res, next) => {
  try {
    assertId(req.params.id, "planner id");
    const entry = await svc.ownPlanEntry(req.user._id, req.params.id);
    await SmartbookPlanEntry.deleteOne({ _id: entry._id, userId: req.user._id });
    res.status(200).json({ success: true, message: "Planner entry deleted" });
  } catch (error) {
    next(error);
  }
};

// GET /smartbook/planner/stats?from&to&tz  (tz = minutes east of UTC, e.g. 330 for IST)
exports.planStats = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { from, to } = req.validatedQuery;
    const tz = Number(req.validatedQuery.tz) || 0;
    const start = svc.dayStart(from, tz);
    const end = svc.dayEnd(to, tz);
    const now = new Date();

    const [entries, completedTasks, upcoming] = await Promise.all([
      SmartbookPlanEntry.find({ userId, date: { $gte: from, $lte: to } }).lean(),
      SmartbookTask.countDocuments({ userId, completedAt: { $gte: start, $lte: end } }),
      SmartbookTask.find({ userId, status: "pending", dueDate: { $gte: now, $lte: new Date(now.getTime() + 7 * 864e5) } })
        .sort({ dueDate: 1 }).limit(10).lean(),
    ]);

    const bySubjectMap = new Map();
    let plannedMinutes = 0;
    let doneMinutes = 0;
    let completedEntries = 0;
    for (const e of entries) {
      plannedMinutes += e.plannedMinutes;
      doneMinutes += e.doneMinutes;
      if (e.done) completedEntries += 1;
      const key = e.subject || "General";
      const row = bySubjectMap.get(key) || { subject: key, plannedMinutes: 0, doneMinutes: 0 };
      row.plannedMinutes += e.plannedMinutes;
      row.doneMinutes += e.doneMinutes;
      bySubjectMap.set(key, row);
    }

    res.status(200).json({
      success: true,
      stats: {
        range: { from, to },
        planner: {
          entries: entries.length,
          completedEntries,
          plannedMinutes,
          doneMinutes,
          completionRate: entries.length ? Math.round((completedEntries / entries.length) * 100) : 0,
        },
        tasksCompletedInRange: completedTasks,
        bySubject: [...bySubjectMap.values()].sort((a, b) => b.doneMinutes - a.doneMinutes),
        upcomingDeadlines: upcoming.map(taskPayload),
      },
    });
  } catch (error) {
    next(error);
  }
};

// ================= PREFERENCES =================
exports.getPreferences = async (req, res, next) => {
  try {
    const prefs = await SmartbookPreference.findOne({ userId: req.user._id }).lean();
    const { _id, userId, createdAt, updatedAt, __v, ...values } = prefs || {};
    res.status(200).json({ success: true, preferences: { ...DEFAULT_PREFS, ...values } });
  } catch (error) {
    next(error);
  }
};

exports.updatePreferences = async (req, res, next) => {
  try {
    const prefs = await SmartbookPreference.findOneAndUpdate(
      { userId: req.user._id },
      { $set: req.body },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
    ).lean();
    const { _id, userId, createdAt, updatedAt, __v, ...values } = prefs;
    res.status(200).json({ success: true, preferences: { ...DEFAULT_PREFS, ...values } });
  } catch (error) {
    next(error);
  }
};
