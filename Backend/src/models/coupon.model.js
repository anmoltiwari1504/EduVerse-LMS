const mongoose = require("mongoose");

// Discount code managed by administrators. usageCount is only incremented by a redemption flow,
// which is not wired into checkout yet (see the Phase 5 approval list).
const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    description: { type: String, default: "", maxlength: 300 },
    discountType: { type: String, enum: ["fixed", "percentage"], required: true },
    discountValue: { type: Number, required: true, min: 0 },
    minPurchase: { type: Number, default: 0, min: 0 },
    scope: { type: String, enum: ["platform", "course"], default: "platform", index: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", index: true },
    startsAt: { type: Date },
    expiresAt: { type: Date, index: true },
    usageLimit: { type: Number, min: 1, default: null },
    usageCount: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Visiter" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Coupon", couponSchema);
