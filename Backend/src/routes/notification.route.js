const express = require("express");
const router = express.Router();

const notifications = require("../controllers/notification.controller");
const { protect } = require("../middlewares/auth.middleware");

// any signed-in account (student, instructor or admin) sees its own notifications
router.use(protect);

router.get("/", notifications.list);
router.post("/read-all", notifications.markAllRead);
router.post("/:id/read", notifications.markRead);

module.exports = router;
