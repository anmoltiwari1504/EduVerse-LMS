const mongoose = require("mongoose");

const planGoalSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: "", trim: true, maxlength: 500 },
    courseTitle: { type: String, default: "", trim: true },
    estimatedMinutes: { type: Number, default: 30, min: 5, max: 600 },
    priority: { type: String, enum: ["high", "medium", "low"], default: "medium" },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { _id: true }
);

const aiLearningPlanSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Visiter",
      required: true,
      unique: true,
      index: true,
    },
    weeklyHours: { type: Number, default: 5, min: 1, max: 60 },
    goalNote: { type: String, default: "", maxlength: 400 },
    summary: { type: String, default: "", maxlength: 1500 },
    recommendedTopics: { type: [String], default: [] },
    revisionSuggestions: { type: [String], default: [] },
    studySessions: { type: [String], default: [] },
    goals: { type: [planGoalSchema], default: [] },
    progressPercent: { type: Number, default: 0, min: 0, max: 100 },
    dataSnapshot: {
      enrolledCount: { type: Number, default: 0 },
      completedLectures: { type: Number, default: 0 },
      examAttemptsCount: { type: Number, default: 0 },
    },
    generatedAt: { type: Date, default: Date.now },
    model: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("AiLearningPlan", aiLearningPlanSchema);
