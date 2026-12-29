const mongoose = require("mongoose");

const aiSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: "ai_global", unique: true },
    globalEnabled: { type: Boolean, default: true },
    features: {
      tutor: { type: Boolean, default: true },
      rag: { type: Boolean, default: true },
      studyTools: { type: Boolean, default: true },
      learningPath: { type: Boolean, default: true },
      instructorAssistant: { type: Boolean, default: true },
    },
    dailyUserRequestLimit: { type: Number, default: 50, min: 1, max: 10000 },
    monthlyBudgetUsd: { type: Number, default: 25, min: 0, max: 100000 },
    maxInputChars: { type: Number, default: 12000, min: 500, max: 50000 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("AiSettings", aiSettingsSchema);
