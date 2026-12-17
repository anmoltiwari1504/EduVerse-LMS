const express = require("express");
const router = express.Router();

const announcement = require("../controllers/announcement.controller");
const { protect } = require("../middlewares/auth.middleware");

// any signed-in account can read announcements meant for its role
router.use(protect);
router.get("/active", announcement.getActive);

module.exports = router;
