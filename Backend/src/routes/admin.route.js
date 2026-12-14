const express = require("express");
const router = express.Router();

const admin = require("../controllers/admin.controller");
const adminCourse = require("../controllers/adminCourse.controller");

const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/role.middleware");

// every admin route needs a logged-in admin
router.use(protect, authorizeRoles("admin"));

// ================= DASHBOARD =================
router.get("/dashboard", admin.getDashboard);
router.get("/activity", admin.getActivity);

// ================= USERS =================
router.get("/users", admin.getAllUsers);
router.get("/users/export", admin.exportUsers);        // CSV
router.get("/users/:id", admin.getUserById);
router.post("/users", admin.createUser);
router.put("/users/:id", admin.updateUser);
router.put("/user/block/:id", admin.blockUser);
router.post("/user/block/:id", admin.blockUser);
router.put("/users/:id/block", admin.blockUser);
router.post("/users/:id/block", admin.blockUser);
router.put("/user/unblock/:id", admin.unblockUser);
router.post("/user/unblock/:id", admin.unblockUser);
router.put("/users/:id/unblock", admin.unblockUser);
router.post("/users/:id/unblock", admin.unblockUser);

// ================= INSTRUCTORS =================
router.get("/instructors", admin.getAllInstructors);
router.get("/instructors/pending", admin.getPendingInstructors);
router.put("/instructor/approve/:id", admin.approveInstructor);
router.post("/instructor/approve/:id", admin.approveInstructor);
router.put("/instructors/:id/approve", admin.approveInstructor);
router.post("/instructors/:id/approve", admin.approveInstructor);
router.put("/instructor/reject/:id", admin.rejectInstructor);
router.post("/instructor/reject/:id", admin.rejectInstructor);
router.put("/instructors/:id/reject", admin.rejectInstructor);
router.post("/instructors/:id/reject", admin.rejectInstructor);

// ================= COURSES =================
router.get("/courses", adminCourse.getCourses);
router.post("/courses", adminCourse.createCourse);
router.get("/courses/:id", adminCourse.getCourse);
router.put("/courses/:id", adminCourse.updateCourse);
router.delete("/courses/:id", adminCourse.deleteCourse);
router.put("/courses/:id/publish", adminCourse.publishCourse);
router.post("/courses/:id/publish", adminCourse.publishCourse);
router.patch("/courses/:id/publish", adminCourse.publishCourse);
router.put("/courses/:id/unpublish", adminCourse.unpublishCourse);
router.post("/courses/:id/unpublish", adminCourse.unpublishCourse);
router.patch("/courses/:id/unpublish", adminCourse.unpublishCourse);

// lectures of a course
router.get("/courses/:id/lectures", adminCourse.getLectures);
router.post("/courses/:id/lectures", adminCourse.createLecture);
router.put("/lectures/:lectureId", adminCourse.updateLecture);
router.delete("/lectures/:lectureId", adminCourse.deleteLecture);

// assignments of a course + grading
router.get("/assignments", adminCourse.getAssignments);
router.post("/courses/:id/assignments", adminCourse.createAssignment);
router.put("/assignments/:assignmentId", adminCourse.updateAssignment);
router.delete("/assignments/:assignmentId", adminCourse.deleteAssignment);
router.get("/assignments/:assignmentId/submissions", adminCourse.getSubmissions);
router.put("/submissions/:submissionId/grade", adminCourse.gradeSubmission);

// ================= ENROLLMENTS =================
router.get("/enrollments", admin.getAllEnrollments);
router.get("/enrollments/export", admin.exportEnrollments); // CSV
router.put("/enrollments/:id/cancel", admin.cancelEnrollment);
router.put("/enrollments/:id/status", admin.updateEnrollmentStatus);

// ================= SETTINGS =================
router.get("/settings", admin.getSettings);
router.put("/settings", admin.updateSettings);

module.exports = router;
