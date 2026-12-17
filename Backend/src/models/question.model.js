const mongoose = require("mongoose");

// One MCQ. "single" questions have exactly one correct option, "multiple" questions have two or more.
const optionSchema = new mongoose.Schema(
    {
        text: { type: String, required: true, trim: true, maxlength: 500 },
        isCorrect: { type: Boolean, default: false }
    },
    { _id: true }
);

const questionSchema = new mongoose.Schema(
    {
        bankId: { type: mongoose.Schema.Types.ObjectId, ref: "QuestionBank", required: true, index: true },
        instructorId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true, index: true },
        prompt: { type: String, required: true, trim: true, maxlength: 2000 },
        description: { type: String, trim: true, maxlength: 2000, default: "" },
        explanation: { type: String, trim: true, maxlength: 3000, default: "" },
        type: { type: String, enum: ["single", "multiple"], required: true },
        options: {
            type: [optionSchema],
            validate: [(v) => v.length >= 2 && v.length <= 6, "A question needs between 2 and 6 options"]
        },
        difficulty: { type: String, enum: ["easy", "medium", "hard"], default: "medium" },
        topic: { type: String, trim: true, maxlength: 100, default: "General" },
        category: { type: String, trim: true, maxlength: 100, default: "General" },
        marks: { type: Number, min: 0.5, max: 100, default: 1 },
        isActive: { type: Boolean, default: true }
    },
    { timestamps: true }
);

questionSchema.index({ bankId: 1, isActive: 1, difficulty: 1 });

module.exports = mongoose.model("Question", questionSchema);
