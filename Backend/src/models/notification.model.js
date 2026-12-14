const mongoose = require("mongoose");

// In-app notification. Either addressed to one account (recipient) or to everyone with a role (audience).
// readBy holds the ids of the accounts that have already seen it, so each user has their own read state.
const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", index: true },
    audience: { type: String, enum: ["admin", "student", "instructor"], index: true },
    type: { type: String, required: true },
    title: { type: String, required: true },
    message: { type: String, default: "" },
    link: { type: String },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "Visiter" }],
  },
  { timestamps: true }
);

notificationSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
