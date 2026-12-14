const mongoose = require("mongoose");

const submissionSchema = new mongoose.Schema(
    {
        assignmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Assignment", required: true, index: true },
        studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true, index: true },
        content: { type: String },
        fileUrl: { type: String },
        submittedAt: { type: Date, default: Date.now },
        status: { type: String, enum: ["submitted", "graded"], default: "submitted" },
        grade: { type: Number },
        feedback: { type: String }
    },
    { timestamps: true }
);

// one submission per student per assignment (re-submitting overwrites it)
submissionSchema.index({ assignmentId: 1, studentId: 1 }, { unique: true });

module.exports = mongoose.model("Submission", submissionSchema);
