const mongoose = require("mongoose");

// One page of a notebook. `content` is the validated block document (see services/smartbook.content.js).
// `revision` increases on every content save and is used to detect stale or concurrent edits.
const smartbookPageSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true },
    notebookId: { type: mongoose.Schema.Types.ObjectId, ref: "SmartbookNotebook", required: true },
    title: { type: String, default: "Untitled page", trim: true, maxlength: 200 },
    order: { type: Number, required: true, min: 0 },
    content: { type: mongoose.Schema.Types.Mixed, default: () => ({ version: 1, blocks: [] }) },
    revision: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

smartbookPageSchema.index({ notebookId: 1, order: 1 });
smartbookPageSchema.index({ userId: 1, notebookId: 1 });

module.exports = mongoose.model("SmartbookPage", smartbookPageSchema);
