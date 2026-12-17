const mongoose = require("mongoose");

// An examination for one instructor-owned course. Questions come either from a fixed list
// or are drawn at random from banks when an attempt starts.
const examSchema = new mongoose.Schema(
    {
        instructorId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true, index: true },
        courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
        sectionName: { type: String, trim: true, maxlength: 100, default: "" },
        title: { type: String, required: true, trim: true, maxlength: 150 },
        instructions: { type: String, trim: true, maxlength: 5000, default: "" },
        durationMinutes: { type: Number, required: true, min: 1, max: 600 },
        totalMarks: { type: Number, required: true, min: 1, max: 10000 },
        passingMarks: { type: Number, required: true, min: 0 },
        maxAttempts: { type: Number, default: 1, min: 1, max: 20 },
        startsAt: { type: Date, required: true },
        endsAt: { type: Date, required: true },
        negativeMarking: {
            enabled: { type: Boolean, default: false },
            // marks deducted for each wrong answer, in exam marks
            penalty: { type: Number, default: 0, min: 0, max: 100 }
        },
        randomizeQuestions: { type: Boolean, default: false },
        randomizeOptions: { type: Boolean, default: false },
        selection: {
            mode: { type: String, enum: ["fixed", "random"], default: "fixed" },
            questionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Question" }],
            bankIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "QuestionBank" }],
            count: { type: Number, default: 0, min: 0, max: 500 },
            difficulty: { type: String, enum: ["any", "easy", "medium", "hard"], default: "any" },
            topic: { type: String, trim: true, maxlength: 100, default: "" }
        },
        // result visibility, set by the instructor
        showScore: { type: Boolean, default: true },
        showCorrectAnswers: { type: String, enum: ["never", "after_submit", "after_end"], default: "after_submit" },
        showExplanations: { type: Boolean, default: false },
        status: { type: String, enum: ["draft", "published", "archived"], default: "draft", index: true },
        publishedAt: { type: Date }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Exam", examSchema);
