const express = require("express");
const router = express.Router();

const sb = require("../controllers/smartbook.controller");
const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/role.middleware");
const { validateBody, validateQuery } = require("../middlewares/validate.middleware");
const { limitBy } = require("../utils/rateLimit");
const s = require("../validators/smartbook.schema");

// SmartBook is for students. Every route needs a logged-in student, and every query is scoped to that student.
router.use(protect, authorizeRoles("student"));

// notebooks and pages
router.get("/notebooks", sb.listNotebooks);
router.post("/notebooks", validateBody(s.notebookCreate), sb.createNotebook);
router.get("/notebooks/:id", sb.getNotebook);
router.patch("/notebooks/:id", validateBody(s.notebookUpdate), sb.updateNotebook);
router.delete("/notebooks/:id", sb.deleteNotebook);
router.post("/notebooks/:id/pages", validateBody(s.pageCreate), sb.createPage);
router.patch("/notebooks/:id/pages/order", validateBody(s.pageOrder), sb.reorderPages);

router.get("/pages/:pageId", sb.getPage);
router.patch("/pages/:pageId", validateBody(s.pageRename), sb.renamePage);
router.delete("/pages/:pageId", sb.deletePage);
// autosave runs often, so it has its own limit (per student)
router.put(
  "/pages/:pageId/content",
  limitBy("smartbook-save", 240, 60 * 1000, (req) => String(req.user._id)),
  validateBody(s.pageContentSave),
  sb.savePageContent
);

// task lists and tasks
router.get("/tasks/lists", sb.listTaskLists);
router.post("/tasks/lists", validateBody(s.taskListCreate), sb.createTaskList);
router.patch("/tasks/lists/:id", validateBody(s.taskListUpdate), sb.updateTaskList);
router.delete("/tasks/lists/:id", sb.deleteTaskList);
router.get("/tasks/summary", sb.taskSummary);
router.get("/tasks", validateQuery(s.taskQuery), sb.listTasks);
router.post("/tasks", validateBody(s.taskCreate), sb.createTask);
router.patch("/tasks/:id", validateBody(s.taskUpdate), sb.updateTask);
router.patch("/tasks/:id/status", validateBody(s.taskStatus), sb.setTaskStatus);
router.delete("/tasks/:id", sb.deleteTask);

// planner
router.get("/planner", validateQuery(s.planRange), sb.listPlan);
router.post("/planner", validateBody(s.planCreate), sb.createPlan);
router.patch("/planner/:id", validateBody(s.planUpdate), sb.updatePlan);
router.delete("/planner/:id", sb.deletePlan);
router.get("/planner/stats", validateQuery(s.planStatsQuery), sb.planStats);

// preferences
router.get("/preferences", sb.getPreferences);
router.put("/preferences", validateBody(s.preferencesUpdate), sb.updatePreferences);

module.exports = router;
