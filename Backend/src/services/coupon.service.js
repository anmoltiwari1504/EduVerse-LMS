const AppError = require("../utils/AppError");

const CODE_RE = /^[A-Z0-9_-]{3,32}$/;
const round2 = (n) => Math.round(n * 100) / 100;

const normalizeCode = (code) => String(code || "").trim().toUpperCase();

// Field rules that need more than one field at a time. Throws AppError(400) on the first failure.
const checkCouponRules = (c) => {
  if (c.discountType === "percentage" && (c.discountValue <= 0 || c.discountValue > 100)) {
    throw new AppError("Percentage discount must be greater than 0 and at most 100", 400);
  }
  if (c.discountType === "fixed" && c.discountValue <= 0) {
    throw new AppError("Fixed discount must be greater than 0", 400);
  }
  if (c.scope === "course" && !c.courseId) throw new AppError("A course must be chosen for a course-specific coupon", 400);
  if (c.scope === "platform" && c.courseId) throw new AppError("Platform-wide coupons cannot be tied to a course", 400);
  if (c.startsAt && c.expiresAt && new Date(c.expiresAt) <= new Date(c.startsAt)) {
    throw new AppError("Expiry must be after the start date", 400);
  }
  if (c.usageLimit !== null && c.usageLimit !== undefined && c.usageLimit < 1) {
    throw new AppError("Usage limit must be at least 1", 400);
  }
};

// Read-only eligibility check and discount maths. Writes nothing.
// Returns { valid, reason } or { valid, price, discount, finalPrice }.
const evaluateCoupon = (coupon, { price, courseId, now = new Date() }) => {
  const base = round2(Number(price) || 0);
  if (!coupon) return { valid: false, reason: "Coupon not found" };
  if (!coupon.isActive) return { valid: false, reason: "Coupon is disabled" };
  if (coupon.startsAt && now < new Date(coupon.startsAt)) return { valid: false, reason: "Coupon is not active yet" };
  if (coupon.expiresAt && now > new Date(coupon.expiresAt)) return { valid: false, reason: "Coupon has expired" };
  if (coupon.usageLimit != null && coupon.usageCount >= coupon.usageLimit) {
    return { valid: false, reason: "Coupon usage limit has been reached" };
  }
  if (coupon.scope === "course" && String(coupon.courseId) !== String(courseId)) {
    return { valid: false, reason: "Coupon does not apply to this course" };
  }
  if (base < (coupon.minPurchase || 0)) {
    return { valid: false, reason: `Minimum purchase of ${coupon.minPurchase} is required` };
  }
  if (base <= 0) return { valid: false, reason: "This course is free, so no discount applies" };

  const raw = coupon.discountType === "percentage" ? (base * coupon.discountValue) / 100 : coupon.discountValue;
  const discount = round2(Math.min(raw, base));
  return { valid: true, price: base, discount, finalPrice: round2(base - discount) };
};

// Status label shown in the admin list.
const couponStatus = (c, now = new Date()) => {
  if (!c.isActive) return "disabled";
  if (c.expiresAt && now > new Date(c.expiresAt)) return "expired";
  if (c.usageLimit != null && c.usageCount >= c.usageLimit) return "exhausted";
  if (c.startsAt && now < new Date(c.startsAt)) return "scheduled";
  return "active";
};

module.exports = { CODE_RE, normalizeCode, checkCouponRules, evaluateCoupon, couponStatus, round2 };
