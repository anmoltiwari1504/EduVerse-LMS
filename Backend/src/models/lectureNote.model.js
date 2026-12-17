const mongoose = require("mongoose");

// personal notes a student writes for one lecture (private to that student)
const lectureNoteSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true },
    lectureId: { type: mongoose.Schema.Types.ObjectId, ref: "Lecture", required: true },
    content: { type: String, required: true, trim: true, maxlength: 5000 },
  },
  { timestamps: true }
);

lectureNoteSchema.index({ userId: 1, lectureId: 1, createdAt: 1 });
lectureNoteSchema.index({ userId: 1, courseId: 1 });

module.exports = mongoose.model("LectureNote", lectureNoteSchema);
