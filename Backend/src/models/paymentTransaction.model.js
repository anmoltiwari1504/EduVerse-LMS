const mongoose = require("mongoose");

const paymentTransactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter", required: true, index: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: "EnrolledUser", index: true },
    razorpayOrderId: { type: String, unique: true, sparse: true, index: true },
    razorpayPaymentId: { type: String, index: true },
    razorpaySignature: { type: String, select: false },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR" },
    couponCode: { type: String, trim: true },
    discountAmount: { type: Number, default: 0 },
    paymentStatus: {
      type: String,
      enum: ["CREATED", "PAYMENT_PENDING", "PAYMENT_VERIFIED", "PAYMENT_FAILED", "REFUNDED"],
      default: "CREATED",
      index: true,
    },
    approvalStatus: {
      type: String,
      enum: ["PENDING_ADMIN_APPROVAL", "APPROVED", "REJECTED"],
      default: "PENDING_ADMIN_APPROVAL",
      index: true,
    },
    verifiedAt: { type: Date },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter" },
    reviewedAt: { type: Date },
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    failureReason: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("PaymentTransaction", paymentTransactionSchema);
