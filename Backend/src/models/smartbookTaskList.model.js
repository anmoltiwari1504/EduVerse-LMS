const mongoose = require("mongoose");

// A named list of tasks for a subject, course, project or personal goal.
const smartbookTaskListSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    kind: { type: String, enum: ["subject", "course", "project", "goal", "personal"], default: "personal" },
    color: { type: String, default: "#4f46e5", match: /^#[0-9a-f]{6}$/i },
  },
  { timestamps: true }
);

smartbookTaskListSchema.index({ userId: 1, createdAt: 1 });

module.exports = mongoose.model("SmartbookTaskList", smartbookTaskListSchema);
