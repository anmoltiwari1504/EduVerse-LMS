const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true, trim: true, maxlength: 12000 },
    mode: {
      type: String,
      enum: ["default", "simple", "examples", "step_by_step", "hinglish"],
      default: "default",
    },
    sources: {
      type: [
        new mongoose.Schema(
          {
            documentId: { type: String, default: "" },
            courseName: { type: String, default: "" },
            lectureName: { type: String, default: "" },
            documentName: { type: String, default: "" },
            lectureId: { type: String, default: "" },
            resourceId: { type: String, default: "" },
            pageNumber: { type: Number, default: null },
            score: { type: Number, default: 0 },
            snippet: { type: String, default: "" },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const aiConversationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Visiter",
      required: true,
      index: true,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      default: null,
      index: true,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "New Conversation",
    },
    messages: {
      type: [messageSchema],
      default: [],
    },
    messageCount: { type: Number, default: 0, min: 0 },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

aiConversationSchema.index({ userId: 1, lastMessageAt: -1 });

module.exports = mongoose.model("AiConversation", aiConversationSchema);
