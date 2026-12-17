const mongoose = require("mongoose");

// A question bank belongs to one instructor. It can be tied to a course, or left general (courseId null).
const questionBankSchema = new mongoose.Schema(
    {
        instructorId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true, index: true },
        courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", default: null, index: true },
        name: { type: String, required: true, trim: true, maxlength: 120 },
        description: { type: String, trim: true, maxlength: 1000, default: "" }
    },
    { timestamps: true }
);

module.exports = mongoose.model("QuestionBank", questionBankSchema);
