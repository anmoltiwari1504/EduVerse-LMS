const express = require("express");
const router = express.Router();

const student = require("../controllers/student.controller");
const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/role.middleware");
const { avatarUpload, verifyAvatarContent } = require("../utils/avatarUpload");
const { validateBody } = require("../middlewares/validate.middleware");
const { limitBy } = require("../utils/rateLimit");
const { profileSchema, changePasswordSchema } = require("../validators/auth.schema");
const learning = require("../controllers/learning.controller");
const studentExam = require("../controllers/studentExam.controller");
const examSchema = require("../validators/exam.schema");
const { positionSchema, noteSchema, bookmarkSchema, reviewSchema } = require("../validators/learning.schema");

// every student route needs a logged-in student (or instructor/admin)
router.use(protect, authorizeRoles("student", "instructor", "admin"));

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
router.put("/profile", validateBody(profileSchema), student.updateProfile);
router.put("/profile/change-password",
  limitBy("change-password", 10, 15 * 60 * 1000, (req) => String(req.user._id)),
  validateBody(changePasswordSchema),
  student.changePassword);
router.post("/profile/avatar", avatarUpload, verifyAvatarContent, student.uploadAvatar);

// ---- learning features (Phase 2) ----
// video resume
router.put("/courses/:courseId/lectures/:lectureId/position", validateBody(positionSchema), learning.savePosition);

// personal notes
router.get("/courses/:courseId/notes", learning.listCourseNotes);
router.get("/courses/:courseId/lectures/:lectureId/notes", learning.listLectureNotes);
router.post("/courses/:courseId/lectures/:lectureId/notes", validateBody(noteSchema), learning.createNote);
router.put("/notes/:noteId", validateBody(noteSchema), learning.updateNote);
router.delete("/notes/:noteId", learning.deleteNote);

// bookmarks
router.get("/bookmarks", learning.listBookmarks);
router.post("/bookmarks", validateBody(bookmarkSchema), learning.createBookmark);
router.delete("/bookmarks/:bookmarkId", learning.deleteBookmark);

// reviews (enrolled students only)
router.post("/courses/:courseId/reviews", validateBody(reviewSchema), learning.upsertReview);
router.delete("/courses/:courseId/reviews", learning.deleteReview);

// course resources (enrolled students only; streamed from private storage)
router.get("/courses/:courseId/resources", learning.listStudentResources);
router.get("/resources/:resourceId/download", learning.downloadResource);

// recommendations and dashboard extras
router.get("/recommendations", learning.getRecommendations);
router.get("/learning-summary", learning.getLearningSummary);

// refund requests (records only; EduVerse does not move money from here)
const studentRefund = require("../controllers/studentRefund.controller");
const phase5 = require("../validators/phase5.schema");
router.get("/refunds", studentRefund.listMyRefunds);
router.get("/refunds/eligible", studentRefund.listEligible);
router.post("/refunds", validateBody(phase5.refundRequest), studentRefund.requestRefund);

module.exports = router;

// ---- examinations (students see only published exams of courses they are enrolled in) ----
router.get("/exams", studentExam.listExams);
router.get("/exams/:examId", studentExam.getExam);
router.get("/exams/:examId/attempts", studentExam.listHistory);
router.post("/exams/:examId/attempts", studentExam.startAttempt);
router.get("/attempts/:attemptId", studentExam.getAttempt);
router.put("/attempts/:attemptId/answers", validateBody(examSchema.attemptAnswers), studentExam.saveAnswers);
router.post("/attempts/:attemptId/submit", studentExam.submitAttempt);
