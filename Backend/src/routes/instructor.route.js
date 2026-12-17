const express = require("express");
const router = express.Router();

const instructor = require("../controllers/instructor.controller");
const instructorCourse = require("../controllers/instructorCourse.controller");
const instructorStudents = require("../controllers/instructorStudents.controller");
const instructorAnalytics = require("../controllers/instructorAnalytics.controller");
const instructorAssignment = require("../controllers/instructorAssignment.controller");
const learning = require("../controllers/learning.controller");
const instructorExam = require("../controllers/instructorExam.controller");
const instructorExamAnalytics = require("../controllers/instructorExamAnalytics.controller");
const examSchema = require("../validators/exam.schema");

const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles, requireApprovedInstructor } = require("../middlewares/role.middleware");
const { validateBody, validateQuery } = require("../middlewares/validate.middleware");
const { limitByIp } = require("../utils/rateLimit");
const { applySchema } = require("../validators/auth.schema");
const schema = require("../validators/instructor.schema");
const { avatarUpload, verifyAvatarContent } = require("../utils/avatarUpload");
const { thumbnailUpload, verifyThumbnailContent } = require("../utils/thumbnailUpload");
const { videoUpload, verifyVideoContent } = require("../utils/videoUpload");
const { resourceUpload, verifyResourceContent } = require("../utils/resourceUpload");

// ---- public: "Start Teaching Today" application ----
router.post("/apply", limitByIp("instructor-apply", 10, 60 * 60 * 1000), validateBody(applySchema), instructor.apply);

// ---- approved instructors only (role AND status active). Students and pending instructors get 403. ----
router.use(protect, authorizeRoles("instructor"), requireApprovedInstructor);

// profile and dashboard
router.get("/me", instructor.getMe);
router.put("/profile", validateBody(schema.instructorProfile), instructor.updateProfile);
router.post("/profile/avatar", avatarUpload, verifyAvatarContent, instructor.updateAvatar);
router.get("/dashboard", instructorAnalytics.getDashboard);
router.get("/analytics", validateQuery(schema.analyticsQuery), instructorAnalytics.getAnalytics);

// courses (every handler checks the course belongs to req.user)
router.get("/courses", validateQuery(schema.courseListQuery), instructorCourse.listCourses);
router.post("/courses", validateBody(schema.courseCreate), instructorCourse.createCourse);
router.get("/courses/:courseId", instructorCourse.getCourse);
router.put("/courses/:courseId", validateBody(schema.courseUpdate), instructorCourse.updateCourse);
router.delete("/courses/:courseId", instructorCourse.deleteCourse);
router.put("/courses/:courseId/publish", instructorCourse.publishCourse);
router.put("/courses/:courseId/unpublish", instructorCourse.unpublishCourse);
router.get("/courses/:courseId/preview", instructorCourse.previewCourse);
router.post("/courses/:courseId/thumbnail", thumbnailUpload, verifyThumbnailContent, instructorCourse.uploadThumbnail);

// lectures and sections
router.get("/courses/:courseId/lectures", instructorCourse.listLectures);
router.post("/courses/:courseId/lectures", validateBody(schema.lectureCreate), instructorCourse.createLecture);
router.put("/courses/:courseId/lectures/reorder", validateBody(schema.lectureReorder), instructorCourse.reorderLectures);
router.put("/courses/:courseId/sections/rename", validateBody(schema.sectionRename), instructorCourse.renameSection);
router.put("/lectures/:lectureId", validateBody(schema.lectureUpdate), instructorCourse.updateLecture);
router.delete("/lectures/:lectureId", instructorCourse.deleteLecture);
router.post("/lectures/:lectureId/video", videoUpload, verifyVideoContent, instructorCourse.uploadLectureVideo);

// course resources (the controller checks the course belongs to this instructor)
router.get("/courses/:courseId/resources", learning.listInstructorResources);
router.post("/courses/:courseId/resources", resourceUpload, verifyResourceContent, learning.uploadResource);
router.delete("/courses/:courseId/resources/:resourceId", learning.deleteResource);

// students
router.get("/students", validateQuery(schema.studentsQuery), instructorStudents.listStudents);
router.get("/students/:userId", instructorStudents.getStudent);

// assignments and grading
router.get("/assignments", validateQuery(schema.assignmentsQuery), instructorAssignment.listAssignments);
router.post("/courses/:courseId/assignments", validateBody(schema.assignmentCreate), instructorAssignment.createAssignment);
router.put("/assignments/:assignmentId", validateBody(schema.assignmentUpdate), instructorAssignment.updateAssignment);
router.delete("/assignments/:assignmentId", instructorAssignment.deleteAssignment);
router.get("/assignments/:assignmentId/submissions", instructorAssignment.listSubmissions);
router.put("/submissions/:submissionId/grade", validateBody(schema.grade), instructorAssignment.gradeSubmission);

module.exports = router;

// question banks and questions (every handler checks the bank or question belongs to req.user)
router.get("/question-banks", instructorExam.listBanks);
router.post("/question-banks", validateBody(examSchema.bankCreate), instructorExam.createBank);
router.put("/question-banks/:bankId", validateBody(examSchema.bankUpdate), instructorExam.updateBank);
router.delete("/question-banks/:bankId", instructorExam.deleteBank);
router.get("/question-banks/:bankId/questions", validateQuery(examSchema.questionsQuery), instructorExam.listQuestions);
router.post("/question-banks/:bankId/questions", validateBody(examSchema.questionCreate), instructorExam.createQuestion);
// the controller merges the change with the stored question and re-checks the answer key
router.put("/questions/:questionId", instructorExam.updateQuestion);
router.delete("/questions/:questionId", instructorExam.deleteQuestion);

// examinations
router.get("/exams", validateQuery(examSchema.examsQuery), instructorExam.listExams);
router.post("/exams", instructorExam.createExam);
router.get("/exams/:examId", instructorExam.getExam);
router.put("/exams/:examId", instructorExam.updateExam);
router.delete("/exams/:examId", instructorExam.deleteExam);
router.post("/exams/:examId/status", validateBody(examSchema.examStatus), instructorExam.changeStatus);
router.get("/exams/:examId/preview", instructorExam.previewExam);
router.get("/exams/:examId/analytics", instructorExamAnalytics.examAnalytics);
router.get("/exams/:examId/attempts", validateQuery(examSchema.attemptsQuery), instructorExamAnalytics.listAttempts);
router.get("/exams/:examId/export.csv", instructorExamAnalytics.exportCsv);
router.get("/attempts/:attemptId", instructorExamAnalytics.getAttempt);
router.get("/analytics/exams", validateQuery(examSchema.examAnalyticsQuery), instructorExamAnalytics.courseAnalytics);
