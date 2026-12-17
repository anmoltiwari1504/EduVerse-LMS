const express = require("express");

const router = express.Router();

const {
  getCourses, getCategories, getCourse, enroll, getCourseAccess, getCourseLectures, getFreePreview,
} = require("../controllers/course.controller.js");

const learning = require("../controllers/learning.controller.js");
const { protect, optionalAuth } = require("../middlewares/auth.middleware.js");
const { authorizeRoles } = require("../middlewares/role.middleware.js");

// ---- public ----
router.get("/", getCourses);
router.get("/:courseId/reviews", optionalAuth, learning.getCourseReviews);
router.get("/:courseId/lectures/:lectureId/preview", getFreePreview);
router.get("/categories", getCategories);

// ---- logged in ----
router.post("/:courseId/enroll", protect, authorizeRoles("student"), enroll);
router.get("/:courseId/access", protect, getCourseAccess);
router.get("/:courseId/lectures", protect, getCourseLectures);

// ---- public (shows `enrolled` when a token is sent). keep LAST: it matches any single segment ----
router.get("/:idOrSlug", optionalAuth, getCourse);

module.exports = router;
