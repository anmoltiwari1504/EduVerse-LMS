const mongoose = require("mongoose");

// One student attempt. Questions are copied into the attempt when it starts, so the answer key stored here
// is the one used for scoring, and later edits to the question bank cannot change a running or finished attempt.
// The answer key (isCorrect, explanation) is never sent to the student before the result is released.
const attemptOptionSchema = new mongoose.Schema(
    { text: String, isCorrect: { type: Boolean, default: false } },
    { _id: true }
);

const attemptQuestionSchema = new mongoose.Schema(
    {
        questionId: { type: mongoose.Schema.Types.ObjectId, ref: "Question", required: true },
        prompt: String,
        description: String,
        explanation: String,
        type: { type: String, enum: ["single", "multiple"] },
        marks: Number,
        options: [attemptOptionSchema],
        // order in which the options are shown to the student (option _ids)
        displayOrder: [mongoose.Schema.Types.ObjectId]
    },
    { _id: false }
);

const attemptAnswerSchema = new mongoose.Schema(
    {
        questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
        optionIds: [mongoose.Schema.Types.ObjectId],
        markedForReview: { type: Boolean, default: false }
    },
    { _id: false }
);

const examAttemptSchema = new mongoose.Schema(
    {
        examId: { type: mongoose.Schema.Types.ObjectId, ref: "Exam", required: true, index: true },
        studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true, index: true },
        courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
        attemptNumber: { type: Number, required: true, min: 1 },
        status: { type: String, enum: ["in_progress", "submitting", "submitted", "expired"], default: "in_progress", index: true },
        startedAt: { type: Date, required: true },
        deadlineAt: { type: Date, required: true },
        submittedAt: { type: Date },
        timeTakenSeconds: { type: Number, default: 0 },
        lastSavedAt: { type: Date },
        questions: [attemptQuestionSchema],
        answers: [attemptAnswerSchema],
        // snapshot of the exam settings used for scoring
        examTitle: String,
        totalMarks: Number,
        passingMarks: Number,
        negativePenalty: { type: Number, default: 0 },
        // results, filled in when the attempt is evaluated
        score: { type: Number },
        percentage: { type: Number },
        passed: { type: Boolean },
        correctCount: { type: Number, default: 0 },
        wrongCount: { type: Number, default: 0 },
        unansweredCount: { type: Number, default: 0 },
        // per question: correct | wrong | unanswered, and the marks awarded (may be negative)
        results: [{
            _id: false,
            questionId: mongoose.Schema.Types.ObjectId,
            outcome: { type: String, enum: ["correct", "wrong", "unanswered"] },
            awarded: Number
        }]
    },
    { timestamps: true }
);

// one attempt in progress per student per exam (a second start returns the existing one)
examAttemptSchema.index(
    { examId: 1, studentId: 1 },
    { unique: true, partialFilterExpression: { status: { $in: ["in_progress", "submitting"] } } }
);
examAttemptSchema.index({ examId: 1, studentId: 1, attemptNumber: 1 }, { unique: true });

module.exports = mongoose.model("ExamAttempt", examAttemptSchema);
