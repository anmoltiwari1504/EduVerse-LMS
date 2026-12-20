const mongoose = require("mongoose");

// Public images (profile photos, course thumbnails) are kept in MongoDB instead of on the server disk,
// because Render's disk is wiped on every deploy, restart and wake-up. They are still served from
// /uploads/<kind>/<filename>, so the paths already saved on users and courses keep working.
const uploadedImageSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ["avatars", "thumbnails"], required: true },
    filename: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true }
);

uploadedImageSchema.index({ kind: 1, filename: 1 }, { unique: true });

module.exports = mongoose.model("UploadedImage", uploadedImageSchema);  