const mongoose = require("mongoose");

// a student's saved course (lectureId empty) or saved lecture
const bookmarkSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true },
    lectureId: { type: mongoose.Schema.Types.ObjectId, ref: "Lecture", default: null },
  },
  { timestamps: true }
);

// null lectureId counts as a value in unique indexes, so one course bookmark per student per course
bookmarkSchema.index({ userId: 1, courseId: 1, lectureId: 1 }, { unique: true });

module.exports = mongoose.model("Bookmark", bookmarkSchema);
