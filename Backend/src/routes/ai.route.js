const express = require("express");
const router = express.Router();

const aiController = require("../controllers/ai.controller");
const aiTutorController = require("../controllers/aiTutor.controller");
const aiRagController = require("../controllers/aiRag.controller");
const aiStudyController = require("../controllers/aiStudy.controller");
const aiLearningPathController = require("../controllers/aiLearningPath.controller");
const aiInstructorController = require("../controllers/aiInstructor.controller");
const aiAdminController = require("../controllers/aiAdmin.controller");
const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/role.middleware");
const { validateBody } = require("../middlewares/validate.middleware");
const {
  requireAiEnabled,
  aiRateLimit,
  enforceAiInputSize,
  enforceAiBudget,
} = require("../middlewares/ai.middleware");
const {
  pingSchema,
  createConversationSchema,
  renameConversationSchema,
  sendMessageSchema,
  processDocumentSchema,
  ragSearchSchema,
  summarySchema,
  generateQuizSchema,
  evaluateQuizSchema,
  updateGeneratedQuestionSchema,
  approveQuestionSchema,
  generatePlanSchema,
  updateGoalSchema,
  analyzeSubmissionSchema,
  instructorContentSchema,
  updateAiSettingsSchema,
} = require("../validators/ai.schema");

// All AI infrastructure endpoints require an authenticated user
router.use(protect, authorizeRoles("student", "instructor", "admin"));

router.get("/status", aiController.getStatus);
router.get("/usage", aiController.getUsage);

router.post(
  "/ping",
  requireAiEnabled,
  aiRateLimit("health"),
  enforceAiInputSize,
  enforceAiBudget,
  validateBody(pingSchema),
  aiController.ping
);

// ---- Phase 2: AI Personal Tutor (students; admins/instructors also allowed if authenticated) ----
router.get("/tutor/conversations", aiTutorController.listConversations);
router.post(
  "/tutor/conversations",
  validateBody(createConversationSchema),
  aiTutorController.createConversation
);
router.get("/tutor/conversations/:id", aiTutorController.getConversation);
router.patch(
  "/tutor/conversations/:id",
  validateBody(renameConversationSchema),
  aiTutorController.renameConversation
);
router.delete("/tutor/conversations/:id", aiTutorController.deleteConversation);
router.post(
  "/tutor/conversations/:id/messages",
  requireAiEnabled,
  aiRateLimit("tutor"),
  enforceAiInputSize,
  enforceAiBudget,
  validateBody(sendMessageSchema),
  aiTutorController.sendMessage
);

// ---- Phase 3: RAG & Course Knowledge Retrieval ----
router.get("/rag/courses/:courseId/documents", aiRagController.listCourseDocuments);
router.post(
  "/rag/documents/process",
  authorizeRoles("instructor", "admin"),
  requireAiEnabled,
  aiRateLimit("rag_process"),
  enforceAiBudget,
  validateBody(processDocumentSchema),
  aiRagController.processDocument
);
router.post(
  "/rag/documents/:documentId/retry",
  authorizeRoles("instructor", "admin"),
  requireAiEnabled,
  aiRateLimit("rag_process"),
  enforceAiBudget,
  aiRagController.retryDocument
);
router.delete(
  "/rag/documents/:documentId",
  authorizeRoles("instructor", "admin"),
  aiRagController.deleteDocument
);
router.post(
  "/rag/search",
  requireAiEnabled,
  aiRateLimit("rag_search"),
  enforceAiInputSize,
  enforceAiBudget,
  validateBody(ragSearchSchema),
  aiRagController.search
);

// ---- Phase 4: AI Summaries, Notes & Quiz Generation ----
router.post(
  "/study/summaries",
  requireAiEnabled,
  aiRateLimit("summary"),
  enforceAiInputSize,
  enforceAiBudget,
  validateBody(summarySchema),
  aiStudyController.generateSummary
);
router.post(
  "/study/quizzes/generate",
  requireAiEnabled,
  aiRateLimit("quiz"),
  enforceAiInputSize,
  enforceAiBudget,
  validateBody(generateQuizSchema),
  aiStudyController.generateQuiz
);
router.get("/study/questions", aiStudyController.listQuestions);
router.put(
  "/study/questions/:id",
  authorizeRoles("instructor", "admin"),
  validateBody(updateGeneratedQuestionSchema),
  aiStudyController.updateQuestion
);
router.post(
  "/study/quizzes/evaluate",
  validateBody(evaluateQuizSchema),
  aiStudyController.evaluateQuiz
);
router.post(
  "/study/questions/:id/approve",
  authorizeRoles("instructor", "admin"),
  validateBody(approveQuestionSchema),
  aiStudyController.approveQuestion
);
router.post(
  "/study/questions/:id/reject",
  authorizeRoles("instructor", "admin"),
  aiStudyController.rejectQuestion
);

// ---- Phase 5: Personalized Learning Path & Recommendations ----
router.get("/learning/insights", aiLearningPathController.getInsights);
router.post(
  "/learning/plan",
  requireAiEnabled,
  aiRateLimit("learning_plan"),
  enforceAiInputSize,
  enforceAiBudget,
  validateBody(generatePlanSchema),
  aiLearningPathController.generatePlan
);
router.patch(
  "/learning/plan/goals/:goalId",
  validateBody(updateGoalSchema),
  aiLearningPathController.updateGoal
);

// ---- Phase 6: AI Instructor Assistant & Assignment Feedback ----
router.get(
  "/instructor/courses/:courseId/insights",
  authorizeRoles("instructor", "admin"),
  aiInstructorController.getCourseInsights
);
router.post(
  "/instructor/submissions/:submissionId/analyze",
  authorizeRoles("instructor", "admin"),
  requireAiEnabled,
  aiRateLimit("instructor_feedback"),
  enforceAiInputSize,
  enforceAiBudget,
  validateBody(analyzeSubmissionSchema),
  aiInstructorController.analyzeSubmission
);
router.post(
  "/instructor/content",
  authorizeRoles("instructor", "admin"),
  requireAiEnabled,
  aiRateLimit("instructor_content"),
  enforceAiInputSize,
  enforceAiBudget,
  validateBody(instructorContentSchema),
  aiInstructorController.generateContent
);

// ---- Phase 7: Admin AI Management & Analytics ----
router.get(
  "/admin/overview",
  authorizeRoles("admin"),
  aiAdminController.getOverview
);
router.put(
  "/admin/settings",
  authorizeRoles("admin"),
  validateBody(updateAiSettingsSchema),
  aiAdminController.updateSettings
);

module.exports = router;
