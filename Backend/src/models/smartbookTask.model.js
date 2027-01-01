const mongoose = require("mongoose");

// A task inside one of the owner's task lists.
const smartbookTaskSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true },
    listId: { type: mongoose.Schema.Types.ObjectId, ref: "SmartbookTaskList", required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: "", trim: true, maxlength: 2000 },
    status: { type: String, enum: ["pending", "completed"], default: "pending" },
    priority: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    dueDate: { type: Date, default: null },
    category: { type: String, default: "", trim: true, maxlength: 80 },
    reminderAt: { type: Date, default: null },
    // set when the reminder notification has been created, so each reminder fires once
    reminderSentAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

smartbookTaskSchema.index({ userId: 1, status: 1, dueDate: 1 });
smartbookTaskSchema.index({ userId: 1, listId: 1 });
smartbookTaskSchema.index({ userId: 1, completedAt: 1 });
smartbookTaskSchema.index({ reminderAt: 1, reminderSentAt: 1, status: 1 });

module.exports = mongoose.model("SmartbookTask", smartbookTaskSchema);
