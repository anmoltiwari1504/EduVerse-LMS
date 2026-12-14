const mongoose = require("mongoose");

const certificateSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true, index: true },
        courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true },
        // snapshot so the certificate never changes if a name / title is edited later
        studentName: { type: String, required: true },
        courseTitle: { type: String, required: true },
        code: { type: String, required: true, unique: true },
        issuedAt: { type: Date, default: Date.now }
    },
    { timestamps: true }
);

certificateSchema.index({ userId: 1, courseId: 1 }, { unique: true });

module.exports = mongoose.model("Certificate", certificateSchema);
