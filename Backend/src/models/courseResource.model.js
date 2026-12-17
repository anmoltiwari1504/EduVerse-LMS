const mongoose = require("mongoose");

// downloadable learning material uploaded by the course instructor.
// The file lives in private storage (not the public /uploads folder) and is served only to enrolled students.
const courseResourceSchema = new mongoose.Schema(
  {
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: "", trim: true, maxlength: 500 },
    fileName: { type: String, required: true },     // original name, shown to students
    storedName: { type: String, required: true },   // random name on disk, never shown to users
    mimeType: { type: String, required: true },
    size: { type: Number, required: true, min: 0 },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("CourseResource", courseResourceSchema);
