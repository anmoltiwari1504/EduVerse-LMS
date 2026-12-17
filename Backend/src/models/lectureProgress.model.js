const mongoose = require("mongoose");

// last watched position of a lecture for one student (video resume + "recently watched")
const lectureProgressSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true },
  lectureId: { type: mongoose.Schema.Types.ObjectId, ref: "Lecture", required: true },
  position: { type: Number, default: 0, min: 0 },   // seconds
  duration: { type: Number, default: 0, min: 0 },   // seconds
  lastWatchedAt: { type: Date, default: Date.now },
});

lectureProgressSchema.index({ userId: 1, lectureId: 1 }, { unique: true });
lectureProgressSchema.index({ userId: 1, lastWatchedAt: -1 });

module.exports = mongoose.model("LectureProgress", lectureProgressSchema);
