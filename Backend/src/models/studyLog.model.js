const mongoose = require("mongoose");

// minutes a student spent learning, one row per student / course / day
const studyLogSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true, index: true },
        courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course" },
        day: { type: String, required: true }, // YYYY-MM-DD in the student's timezone
        minutes: { type: Number, default: 0 }
    },
    { timestamps: true }
);

studyLogSchema.index({ userId: 1, courseId: 1, day: 1 }, { unique: true });

module.exports = mongoose.model("StudyLog", studyLogSchema);
