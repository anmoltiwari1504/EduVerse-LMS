const mongoose = require("mongoose");

const aiUsageSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Visiter",
      required: true,
      index: true,
    },
    feature: {
      type: String,
      required: true,
      enum: [
        "health",
        "chat",
        "embedding",
        "document",
        "summary",
        "quiz",
        "recommendation",
        "insight",
        "assignment",
        "other",
      ],
      index: true,
    },
    model: { type: String, required: true, trim: true },
    inputTokens: { type: Number, default: 0, min: 0 },
    outputTokens: { type: Number, default: 0, min: 0 },
    estimatedCostUsd: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      required: true,
      enum: ["success", "failed", "rate_limited", "timeout"],
    },
    errorCode: { type: String, default: "", trim: true },
    durationMs: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

aiUsageSchema.index({ userId: 1, createdAt: -1 });
aiUsageSchema.index({ feature: 1, createdAt: -1 });

module.exports = mongoose.model("AiUsage", aiUsageSchema);
