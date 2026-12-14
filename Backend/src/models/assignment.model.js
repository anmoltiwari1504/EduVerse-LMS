const mongoose = require("mongoose");

const assignmentSchema = new mongoose.Schema(
    {
        courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
        title: { type: String, required: true, trim: true },
        description: { type: String },
        dueDate: { type: Date, required: true },
        maxScore: { type: Number, default: 100 },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter" }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Assignment", assignmentSchema);
