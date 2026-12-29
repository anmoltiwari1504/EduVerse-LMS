const mongoose = require("mongoose");

const aiDocumentChunkSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AiDocument",
      required: true,
      index: true,
    },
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
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CourseResource",
      default: null,
    },
    chunkIndex: { type: Number, required: true, min: 0 },
    content: { type: String, required: true, maxlength: 4000 },
    pageNumber: { type: Number, default: null },
    embedding: { type: [Number], required: true },
    metadata: {
      courseName: { type: String, default: "" },
      lectureName: { type: String, default: "" },
      documentName: { type: String, default: "" },
      sourceType: { type: String, default: "resource" },
    },
  },
  { timestamps: true }
);

aiDocumentChunkSchema.index({ courseId: 1, documentId: 1 });
aiDocumentChunkSchema.index({ documentId: 1, chunkIndex: 1 }, { unique: true });

module.exports = mongoose.model("AiDocumentChunk", aiDocumentChunkSchema);
