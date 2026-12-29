const mongoose = require("mongoose");

const aiGeneratedQuestionSchema = new mongoose.Schema(
  {
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
      index: true,
    },
    lectureId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Lecture",
      default: null,
    },
    bankId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "QuestionBank",
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Visiter",
      required: true,
      index: true,
    },
    createdByRole: {
      type: String,
      enum: ["student", "instructor", "admin"],
      required: true,
    },
    type: {
      type: String,
      enum: ["mcq", "true_false", "short_answer"],
      required: true,
    },
    difficulty: {
      type: String,
      enum: ["easy", "medium", "hard"],
      default: "medium",
    },
    prompt: { type: String, required: true, trim: true, maxlength: 2000 },
    options: { type: [String], default: [] },
    correctAnswer: { type: String, required: true, trim: true, maxlength: 1000 },
    explanation: { type: String, required: true, trim: true, maxlength: 3000 },
    topic: { type: String, trim: true, maxlength: 120, default: "General" },
    sourceRef: { type: String, trim: true, maxlength: 200, default: "" },
    status: {
      type: String,
      enum: ["draft", "approved", "rejected"],
      default: "draft",
      index: true,
    },
    savedQuestionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Question",
      default: null,
    },
  },
  { timestamps: true }
);

aiGeneratedQuestionSchema.index({ createdBy: 1, courseId: 1, createdAt: -1 });
aiGeneratedQuestionSchema.index({ courseId: 1, status: 1 });

module.exports = mongoose.model("AiGeneratedQuestion", aiGeneratedQuestionSchema);
