const AppError = require("../utils/AppError");
const SmartbookNotebook = require("../models/smartbookNotebook.model");
const SmartbookPage = require("../models/smartbookPage.model");
const SmartbookTaskList = require("../models/smartbookTaskList.model");
const SmartbookTask = require("../models/smartbookTask.model");
const SmartbookPlanEntry = require("../models/smartbookPlanEntry.model");
const Notification = require("../models/notification.model");
const { templateContent } = require("./smartbook.content");

// Every lookup filters by owner, so another student's id returns 404 instead of their data.
const ownNotebook = async (userId, id) => {
  const nb = await SmartbookNotebook.findOne({ _id: id, userId });
  if (!nb) throw new AppError("Notebook not found", 404, "NOT_FOUND");
  return nb;
};
const ownPage = async (userId, id) => {
  const page = await SmartbookPage.findOne({ _id: id, userId });
  if (!page) throw new AppError("Page not found", 404, "NOT_FOUND");
  return page;
};
const ownList = async (userId, id) => {
  const list = await SmartbookTaskList.findOne({ _id: id, userId });
  if (!list) throw new AppError("Task list not found", 404, "NOT_FOUND");
  return list;
};
const ownTask = async (userId, id) => {
  const task = await SmartbookTask.findOne({ _id: id, userId });
  if (!task) throw new AppError("Task not found", 404, "NOT_FOUND");
  return task;
};
const ownPlanEntry = async (userId, id) => {
  const entry = await SmartbookPlanEntry.findOne({ _id: id, userId });
  if (!entry) throw new AppError("Planner entry not found", 404, "NOT_FOUND");
  return entry;
};

// Creates the pages for a new notebook from its template (real editable content, not images).
const createTemplatePages = async (userId, notebookId, template, title) => {
  const content = templateContent(template);
  const pageTitle = template === "blank" ? "Page 1" : title;
  return SmartbookPage.create({ userId, notebookId, title: pageTitle, order: 0, content, revision: 0 });
};

// Sends a notification once per task reminder. The task is claimed first, so repeated requests never duplicate it.
// If the notification fails, the claim is released so the reminder is retried on the next request.
const dispatchDueReminders = async (userId, now = new Date()) => {
  const due = await SmartbookTask.find({ userId, status: "pending", reminderAt: { $lte: now }, reminderSentAt: null })
    .select("_id title")
    .limit(50)
    .lean();
  for (const task of due) {
    const claimed = await SmartbookTask.updateOne({ _id: task._id, reminderSentAt: null }, { $set: { reminderSentAt: now } });
    if (claimed.modifiedCount !== 1) continue;
    try {
      await Notification.create({
        recipient: userId,
        type: "smartbook_reminder",
        title: "Task reminder",
        message: task.title,
        link: "/student/smartbook",
      });
    } catch (err) {
      await SmartbookTask.updateOne({ _id: task._id }, { $set: { reminderSentAt: null } }).catch(() => {});
      throw err;
    }
  }
};

// Start/end of a calendar day in the student's timezone. tzOffsetMinutes is minutes east of UTC (IST = 330).
const dayStart = (dateStr, tzOffsetMinutes = 0) => new Date(Date.parse(`${dateStr}T00:00:00.000Z`) - tzOffsetMinutes * 60000);
const dayEnd = (dateStr, tzOffsetMinutes = 0) => new Date(dayStart(dateStr, tzOffsetMinutes).getTime() + 24 * 60 * 60 * 1000 - 1);

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
const sortTasks = (tasks, sort) => {
  const byDue = (a, b) => {
    if (!a.dueDate && !b.dueDate) return 0;
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return new Date(a.dueDate) - new Date(b.dueDate);
  };
  const byCreated = (a, b) => new Date(a.createdAt) - new Date(b.createdAt);
  if (sort === "priority") return tasks.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || byDue(a, b));
  if (sort === "created") return tasks.sort(byCreated);
  return tasks.sort((a, b) => byDue(a, b) || byCreated(a, b));
};

module.exports = {
  ownNotebook, ownPage, ownList, ownTask, ownPlanEntry,
  createTemplatePages, dispatchDueReminders, sortTasks, dayStart, dayEnd,
};
