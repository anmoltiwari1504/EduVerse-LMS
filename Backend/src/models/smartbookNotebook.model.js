const mongoose = require("mongoose");

// A private notebook owned by one student. Pages live in SmartBookPage.
const smartbookNotebookSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: "", trim: true, maxlength: 500 },
    coverColor: { type: String, default: "#4f46e5", match: /^#[0-9a-f]{6}$/i },
    template: {
      type: String,
      enum: ["blank", "lecture", "daily", "weekly", "project", "journal"],
      default: "blank",
    },
    archived: { type: Boolean, default: false },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

smartbookNotebookSchema.index({ userId: 1, archived: 1, updatedAt: -1 });

module.exports = mongoose.model("SmartbookNotebook", smartbookNotebookSchema);
