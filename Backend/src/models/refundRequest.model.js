const mongoose = require("mongoose");

// Refund REQUEST record. Approving or rejecting here changes only this record. No money is moved by EduVerse,
// and the enrolment is not cancelled. Settlement is recorded by an admin after it has been done outside the app.
const historySchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    byId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter" },
    byRole: { type: String },
    note: { type: String, default: "" },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const refundRequestSchema = new mongoose.Schema(
  {
    enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: "EnrolledUser", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true, index: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true, maxlength: 1000 },
    status: { type: String, enum: ["requested", "approved", "rejected"], default: "requested", index: true },
    eligibility: { type: mongoose.Schema.Types.Mixed, default: {} },
    decisionNote: { type: String, default: "", maxlength: 1000 },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter" },
    decidedAt: { type: Date },
    overridden: { type: Boolean, default: false },
    settlement: {
      status: { type: String, enum: ["not_recorded", "recorded"], default: "not_recorded" },
      reference: { type: String, default: "", maxlength: 120 },
      note: { type: String, default: "", maxlength: 500 },
      recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter" },
      recordedAt: { type: Date },
    },
    history: [historySchema],
  },
  { timestamps: true }
);

// at most one open request per enrolment
refundRequestSchema.index(
  { enrollmentId: 1 },
  { unique: true, partialFilterExpression: { status: "requested" } }
);

module.exports = mongoose.model("RefundRequest", refundRequestSchema);
