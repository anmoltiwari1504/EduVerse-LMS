const { z } = require("zod");

const pingSchema = z.object({
  prompt: z
    .string({ required_error: "Prompt is required" })
    .trim()
    .min(1, "Prompt cannot be empty")
    .max(500, "Prompt must be 500 characters or fewer")
    .optional(),
});

const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  courseId: z.string().trim().min(1).nullable().optional(),
});

const renameConversationSchema = z.object({
  title: z.string({ required_error: "Title is required" }).trim().min(1, "Title cannot be empty").max(120),
});

const sendMessageSchema = z.object({
  message: z
    .string({ required_error: "Message is required" })
    .trim()
    .min(1, "Message cannot be empty")
    .max(4000, "Message must be 4000 characters or fewer"),
  mode: z.enum(["default", "simple", "examples", "step_by_step", "hinglish"]).optional().default("default"),
  courseId: z.string().trim().min(1).nullable().optional(),
  stream: z.boolean().optional().default(true),
  useCourseDocs: z.boolean().optional().default(true),
});

const processDocumentSchema = z.object({
  sourceType: z.enum(["resource", "lecture_notes"]),
  resourceId: z.string().trim().min(1).optional(),
  lectureId: z.string().trim().min(1).optional(),
}).refine(
  (d) => (d.sourceType === "resource" ? Boolean(d.resourceId) : Boolean(d.lectureId)),
  { message: "Provide resourceId for resource or lectureId for lecture_notes." }
);

const ragSearchSchema = z.object({
  courseId: z.string().trim().min(1, "courseId is required"),
  query: z.string().trim().min(2, "Query must be at least 2 characters").max(1000),
  topK: z.number().int().min(1).max(10).optional().default(5),
  minScore: z.number().min(0).max(1).optional().default(0.2),
});

const summarySchema = z.object({
  courseId: z.string().trim().min(1, "courseId is required"),
  lectureId: z.string().trim().min(1).nullable().optional(),
  summaryType: z
    .enum(["short", "detailed", "key_points", "definitions", "concept_explanations", "revision_notes", "takeaways"])
    .optional()
    .default("short"),
  saveToNotes: z.boolean().optional().default(false),
});

const generateQuizSchema = z.object({
  courseId: z.string().trim().min(1, "courseId is required"),
  lectureId: z.string().trim().min(1).nullable().optional(),
  bankId: z.string().trim().min(1).nullable().optional(),
  questionType: z.enum(["mcq", "true_false", "short_answer"]).optional().default("mcq"),
  difficulty: z.enum(["easy", "medium", "hard"]).optional().default("medium"),
  count: z.number().int().min(1).max(15).optional().default(5),
});

const evaluateQuizSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().trim().min(1),
        answer: z.string().max(1000).optional().default(""),
      })
    )
    .min(1, "Submit at least one answer"),
});

const updateGeneratedQuestionSchema = z.object({
  prompt: z.string().trim().min(8).max(2000).optional(),
  options: z.array(z.string().trim().min(1).max(500)).min(2).max(6).optional(),
  correctAnswer: z.string().trim().min(1).max(1000).optional(),
  explanation: z.string().trim().min(5).max(3000).optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
  topic: z.string().trim().min(1).max(120).optional(),
});

const approveQuestionSchema = z.object({
  bankId: z.string().trim().min(1).optional(),
});

const generatePlanSchema = z.object({
  weeklyHours: z.number().int().min(1).max(60).optional().default(5),
  goalNote: z.string().trim().max(400).optional().default(""),
  forceRegenerate: z.boolean().optional().default(false),
});

const updateGoalSchema = z.object({
  completed: z.boolean(),
});

const analyzeSubmissionSchema = z.object({
  rubric: z.string().trim().max(2000).optional().default(""),
});

const instructorContentSchema = z.object({
  courseId: z.string().trim().min(1, "courseId is required"),
  task: z.enum(["learning_objectives", "improve_description", "resource_suggestions", "lesson_outline"]),
  input: z.string().trim().max(4000).optional().default(""),
});

const updateAiSettingsSchema = z.object({
  globalEnabled: z.boolean().optional(),
  features: z
    .object({
      tutor: z.boolean().optional(),
      rag: z.boolean().optional(),
      studyTools: z.boolean().optional(),
      learningPath: z.boolean().optional(),
      instructorAssistant: z.boolean().optional(),
    })
    .optional(),
  dailyUserRequestLimit: z.number().int().min(1).max(10000).optional(),
  monthlyBudgetUsd: z.number().min(0).max(100000).optional(),
  maxInputChars: z.number().int().min(500).max(50000).optional(),
});

module.exports = {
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
};
