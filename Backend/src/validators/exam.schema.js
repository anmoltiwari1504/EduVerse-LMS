const { z } = require("zod");

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const text = (max, min = 0) => z.string().trim().min(min, min ? `Must be at least ${min} characters` : undefined).max(max, `Must be ${max} characters or fewer`);
const boolish = z.union([z.boolean(), z.enum(["true", "false"])]).transform((v) => v === true || v === "true");
const num = (min, max) => z.coerce.number().min(min, `Must be at least ${min}`).max(max, `Must be ${max} or less`);
const DIFFICULTY = ["easy", "medium", "hard"];

// ---- question banks ----
exports.bankCreate = z.object({
    name: text(120, 1),
    description: text(1000).optional().default(""),
    courseId: z.union([objectId, z.literal("")]).optional().transform((v) => v || null)
});
// updates only touch the fields that are sent (no defaults, so a rename keeps the description)
exports.bankUpdate = z.object({
    name: text(120, 1).optional(),
    description: text(1000).optional(),
    courseId: z.union([objectId, z.literal("")]).optional().transform((v) => (v === "" ? null : v))
});

// ---- questions ----
const optionInput = z.object({
    text: text(500, 1),
    isCorrect: boolish.optional().default(false)
});

const questionFields = z.object({
    prompt: text(2000, 1),
    description: text(2000).optional().default(""),
    explanation: text(3000).optional().default(""),
    type: z.enum(["single", "multiple"]),
    options: z.array(optionInput).min(2, "Add at least 2 options").max(6, "A question can have at most 6 options"),
    difficulty: z.enum(DIFFICULTY).optional().default("medium"),
    topic: text(100).optional().default("General").transform((v) => v || "General"),
    category: text(100).optional().default("General").transform((v) => v || "General"),
    marks: num(0.5, 100).optional().default(1),
    isActive: boolish.optional().default(true)
});

// the correct-answer rules: one correct option for single, two or more (and at least one wrong) for multiple
const checkAnswerKey = (data, ctx) => {
    const correct = data.options.filter((o) => o.isCorrect).length;
    if (data.type === "single" && correct !== 1) {
        ctx.addIssue({ code: "custom", path: ["options"], message: "A single-answer question needs exactly one correct option" });
    }
    if (data.type === "multiple" && (correct < 2 || correct >= data.options.length)) {
        ctx.addIssue({ code: "custom", path: ["options"], message: "A multiple-answer question needs at least two correct options and at least one wrong option" });
    }
};
exports.questionCreate = questionFields.superRefine(checkAnswerKey);
exports.questionUpdate = questionFields.partial().superRefine((data, ctx) => {
    if (data.options && data.type) checkAnswerKey(data, ctx);
    else if (data.options && !data.type) ctx.addIssue({ code: "custom", message: "Send the question type together with the options" });
});

exports.questionsQuery = z.object({
    search: text(100).optional().default(""),
    difficulty: z.enum(["any", ...DIFFICULTY]).optional().default("any"),
    topic: text(100).optional().default(""),
    category: text(100).optional().default(""),
    type: z.enum(["any", "single", "multiple"]).optional().default("any"),
    page: num(1, 100000).optional().default(1),
    limit: num(1, 100).optional().default(50)
});

// ---- exams ----
const selection = z.object({
    mode: z.enum(["fixed", "random"]),
    questionIds: z.array(objectId).max(500).optional().default([]),
    bankIds: z.array(objectId).max(20).optional().default([]),
    count: num(0, 500).optional().default(0),
    difficulty: z.enum(["any", ...DIFFICULTY]).optional().default("any"),
    topic: text(100).optional().default("")
});

const examFields = z.object({
    courseId: objectId.optional(),
    sectionName: text(100).optional().default(""),
    title: text(150, 1),
    instructions: text(5000).optional().default(""),
    durationMinutes: num(1, 600),
    totalMarks: num(1, 10000),
    passingMarks: num(0, 10000),
    maxAttempts: num(1, 20).optional().default(1),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    negativeMarking: z.object({
        enabled: boolish.optional().default(false),
        penalty: num(0, 100).optional().default(0)
    }).optional().default({ enabled: false, penalty: 0 }),
    randomizeQuestions: boolish.optional().default(false),
    randomizeOptions: boolish.optional().default(false),
    selection,
    showScore: boolish.optional().default(true),
    showCorrectAnswers: z.enum(["never", "after_submit", "after_end"]).optional().default("after_submit"),
    showExplanations: boolish.optional().default(false)
});

const checkExam = (data, ctx) => {
    if (Number.isNaN(data.startsAt.getTime()) || Number.isNaN(data.endsAt.getTime())) {
        ctx.addIssue({ code: "custom", path: ["startsAt"], message: "Valid start and end dates are required" });
        return;
    }
    if (data.endsAt <= data.startsAt) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "The end date must be after the start date" });
    if (data.passingMarks > data.totalMarks) ctx.addIssue({ code: "custom", path: ["passingMarks"], message: "Passing marks cannot be more than total marks" });
    if (data.negativeMarking.enabled && data.negativeMarking.penalty <= 0) {
        ctx.addIssue({ code: "custom", path: ["negativeMarking"], message: "Set a penalty above 0 to enable negative marking" });
    }
    const s = data.selection;
    if (s.mode === "fixed" && s.questionIds.length === 0) {
        ctx.addIssue({ code: "custom", path: ["selection"], message: "Add at least one question" });
    }
    if (s.mode === "random") {
        if (s.bankIds.length === 0) ctx.addIssue({ code: "custom", path: ["selection"], message: "Choose at least one question bank" });
        if (s.count < 1) ctx.addIssue({ code: "custom", path: ["selection"], message: "Choose how many questions to draw" });
    }
    if (data.showExplanations && data.showCorrectAnswers === "never") {
        ctx.addIssue({ code: "custom", path: ["showExplanations"], message: "Explanations need correct answers to be shown" });
    }
};
exports.examCreate = examFields.superRefine(checkExam);
// updates are merged with the stored exam by the controller, then the whole result goes through examCreate
exports.examUpdate = examFields.partial();

exports.examStatus = z.object({ action: z.enum(["publish", "unpublish", "archive"]) });

exports.examsQuery = z.object({
    courseId: objectId.optional(),
    status: z.enum(["all", "draft", "published", "archived"]).optional().default("all"),
    page: num(1, 100000).optional().default(1),
    limit: num(1, 100).optional().default(50)
});

// ---- student attempts ----
exports.attemptAnswers = z.object({
    answers: z.array(z.object({
        questionId: objectId,
        optionIds: z.array(objectId).max(6).optional().default([]),
        markedForReview: boolish.optional().default(false)
    })).max(500)
});

// ---- analytics ----
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
exports.examAnalyticsQuery = z.object({
    from: day.optional(),
    to: day.optional(),
    courseId: objectId.optional()
});
exports.attemptsQuery = z.object({
    studentId: objectId.optional(),
    status: z.enum(["all", "submitted", "expired"]).optional().default("all"),
    page: num(1, 100000).optional().default(1),
    limit: num(1, 100).optional().default(50)
});
