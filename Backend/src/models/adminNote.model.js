const mongoose = require("mongoose");

const adminNoteSchema = new mongoose.Schema(
  {
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    content: { type: String, default: "", trim: true, maxlength: 10000 },
    tag: { type: String, default: "Personal", trim: true, maxlength: 40 },
    pinned: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("AdminNote", adminNoteSchema);
