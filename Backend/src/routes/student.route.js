const express = require("express");
const router = express.Router();

const student = require("../controllers/student.controller");
const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/role.middleware");
const { avatarUpload } = require("../utils/avatarUpload");

// every student route needs a logged-in student
router.use(protect, authorizeRoles("student"));

router.get("/dashboard", student.getDashboard);

router.get("/courses", student.getMyCourses);
router.get("/courses/:courseId", student.getMyCourse);
router.post("/courses/:courseId/lectures/:lectureId/complete", student.completeLecture);

router.post("/study-time", student.logStudyTime);

router.get("/assignments", student.getMyAssignments);
router.post("/assignments/:assignmentId/submit", student.submitAssignment);

router.get("/certificates", student.getMyCertificates);
router.get("/certificates/:id", student.getMyCertificate);

router.get("/profile", student.getProfile);
router.put("/profile", student.updateProfile);
router.put("/profile/change-password", student.changePassword);
router.post("/profile/avatar", avatarUpload, student.uploadAvatar);

module.exports = router;
