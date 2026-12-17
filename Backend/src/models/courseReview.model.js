const mongoose = require("mongoose");

// one review per enrolled student per course
const courseReviewSchema = new mongoose.Schema(
  {
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: "", trim: true, maxlength: 1000 },
  },
  { timestamps: true }
);

courseReviewSchema.index({ courseId: 1, userId: 1 }, { unique: true });
courseReviewSchema.index({ courseId: 1, createdAt: -1 });

module.exports = mongoose.model("CourseReview", courseReviewSchema);
