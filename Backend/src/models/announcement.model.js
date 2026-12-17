const mongoose = require("mongoose");

// Platform-wide notice shown on dashboards. The visible state (live, scheduled, expired) is derived from the dates.
const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    body: { type: String, required: true, trim: true, maxlength: 3000 },
    audience: { type: String, enum: ["all", "student", "instructor"], default: "all", index: true },
    status: { type: String, enum: ["draft", "published", "archived"], default: "draft", index: true },
    publishAt: { type: Date },
    expiresAt: { type: Date },
    publishedAt: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Announcement", announcementSchema);
