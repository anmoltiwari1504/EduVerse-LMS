const mongoose = require("mongoose");

const aiDocumentSchema = new mongoose.Schema(
  {
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
      index: true,
    },
    lectureId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Lecture",
      default: null,
      index: true,
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CourseResource",
      default: null,
      index: true,
    },
    sourceType: {
      type: String,
      enum: ["resource", "lecture_notes"],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    mimeType: { type: String, default: "text/plain" },
    contentHash: { type: String, default: "", index: true },
    status: {
      type: String,
      enum: ["pending", "processing", "completed", "failed"],
      default: "pending",
      index: true,
    },
    errorMessage: { type: String, default: "", maxlength: 500 },
    chunkCount: { type: Number, default: 0, min: 0 },
    pageCount: { type: Number, default: null },
    processedAt: { type: Date, default: null },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Visiter",
      required: true,
    },
  },
  { timestamps: true }
);

aiDocumentSchema.index(
  { courseId: 1, sourceType: 1, resourceId: 1, lectureId: 1 },
  { unique: true }
);

module.exports = mongoose.model("AiDocument", aiDocumentSchema);
