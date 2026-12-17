const crypto = require("crypto");
const mongoose = require("mongoose");
const Razorpay = require("razorpay");

const Course = require("../models/course.model.js");
const Coupon = require("../models/coupon.model.js");
const EnrolledUser = require("../models/enrolledUser.model.js");
const PaymentTransaction = require("../models/paymentTransaction.model.js");
const Visiter = require("../models/Visiter.model.js");
const AppError = require("../utils/AppError.js");
const asyncHandler = require("../middlewares/asyncHandler.js");
const { logActivity } = require("../utils/activity.js");
const { notifyUser } = require("../services/notification.service.js");
const { normalizeCode, evaluateCoupon, round2 } = require("../services/coupon.service.js");
const { sendMail } = require("../utils/mailer.js");
const { buildPaymentReceivedEmail } = require("../utils/paymentEmails.js");

const ACTIVE = ["active", "completed"];

let razorpayClient = null;
const getRazorpay = () => {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) {
    throw new AppError("Payment gateway is not configured", 500);
  }
  if (!razorpayClient) razorpayClient = new Razorpay({ key_id, key_secret });
  return razorpayClient;
};

const findPayableCourse = async (identifier) => {
  let course = null;
  if (identifier && mongoose.Types.ObjectId.isValid(identifier)) {
    course = await Course.findById(identifier);
  }
  if (!course && identifier) {
    course = await Course.findOne({ slug: identifier });
  }
  if (!course || !course.isPublished) {
    throw new AppError("Course not found", 404);
  }
  return course;
};

const priceOf = (course) => Number(course.price) || 0;
const toPaise = (amount) => Math.round((Number(amount) || 0) * 100);

const resolveCouponPricing = async (course, rawCode) => {
  const basePrice = round2(priceOf(course));
  if (!rawCode || !String(rawCode).trim()) {
    return { basePrice, discount: 0, finalPrice: basePrice, coupon: null };
  }
  const code = normalizeCode(rawCode);
  const coupon = await Coupon.findOne({ code });
  const result = evaluateCoupon(coupon, { price: basePrice, courseId: course._id });
  if (!result.valid) {
    throw new AppError(result.reason || "Invalid coupon code", 400);
  }
  return { basePrice, discount: result.discount, finalPrice: result.finalPrice, coupon };
};

// Creates a pending enrollment awaiting admin verification. Returns { enrollment, created }.
const createPendingEnrollment = async (user, course, paid = {}) => {
  const userId = user._id;
  const existing = await EnrolledUser.findOne({ userId, courseId: course._id });
  if (existing && (ACTIVE.includes(existing.status) || existing.status === "pending")) {
    return { enrollment: existing, created: false };
  }

  const data = {
    status: "pending",
    approvalStatus: "PENDING_ADMIN_APPROVAL",
    reviewedBy: undefined,
    reviewedAt: undefined,
    rejectionReason: undefined,
    amount: paid.amount ?? priceOf(course),
    lastAccessedAt: new Date(),
    ...paid,
  };

  try {
    const enrollment = existing
      ? await EnrolledUser.findByIdAndUpdate(existing._id, data, { new: true })
      : await EnrolledUser.create({ userId, courseId: course._id, ...data });

    if (paid.couponCode) {
      await Coupon.updateOne({ code: paid.couponCode }, { $inc: { usageCount: 1 } }).catch(() => {});
    }

    const studentName = `${user.firstname || ""} ${user.lastname || ""}`.trim() || user.usermail || "A student";
    logActivity("enrollment_pending", `${studentName} purchased “${course.title}” (pending approval)`, "amber", userId);
    notifyUser(userId, {
      type: "enrollment_pending",
      title: "Payment received — awaiting admin approval",
      message: `Your payment for ${course.title} was received. You will get an email once an admin approves your enrollment.`,
      link: `/course/${course.slug}`,
    });

    const admins = await Visiter.find({ role: "admin", status: "active" }).select("_id usermail").lean();
    for (const adm of admins) {
      notifyUser(adm._id, {
        type: "enrollment_pending",
        title: "New payment request",
        message: `${studentName} paid for “${course.title}”. Review and approve in Payment Requests.`,
        link: "/anmol/payment-requests",
      });
    }

    const adminEmails = [...new Set([
      ...admins.map((a) => a.usermail).filter(Boolean),
      process.env.ADMIN_OTP_EMAIL,
    ].filter(Boolean))];
    if (adminEmails.length) {
      const siteUrl = (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim();
      sendMail({
        to: adminEmails[0],
        subject: `New Payment Request: ${course.title} (₹${data.amount})`,
        text: `${studentName} (${user.usermail || "no email"}) paid ₹${data.amount} for "${course.title}". Review and approve: ${siteUrl}/anmol/payment-requests`,
        html: `<p><strong>${studentName}</strong> (${user.usermail || ""}) submitted a payment of <strong>₹${data.amount}</strong> for <strong>${course.title}</strong>.</p><p><a href="${siteUrl}/anmol/payment-requests">Review Payment Requests →</a></p>`,
      }).catch((err) => {
        console.error("Admin payment alert email failed:", err.message);
      });
    }

    if (user.usermail) {
      const mail = buildPaymentReceivedEmail({
        studentName,
        courseTitle: course.title,
        amount: data.amount,
        paymentId: paid.razorpayPaymentId,
        orderId: paid.razorpayOrderId,
      });
      sendMail({ to: user.usermail, ...mail }).catch((err) => {
        console.error("Payment received email failed:", err.message);
      });
    }

    return { enrollment, created: true };
  } catch (err) {
    if (err.code === 11000) {
      const winner = await EnrolledUser.findOne({ userId, courseId: course._id });
      return { enrollment: winner, created: false };
    }
    throw err;
  }
};

// POST /api/v1/payment/apply-coupon
const applyCoupon = asyncHandler(async (req, res) => {
  const { courseId, code } = req.body || {};
  if (!courseId || !code) {
    throw new AppError("courseId and coupon code are required", 400);
  }
  const course = await findPayableCourse(courseId);
  const pricing = await resolveCouponPricing(course, code);
  res.status(200).json({
    success: true,
    code: pricing.coupon.code,
    price: pricing.basePrice,
    discount: pricing.discount,
    finalPrice: pricing.finalPrice,
  });
});

// POST /api/v1/payment/order
const createOrder = asyncHandler(async (req, res) => {
  const { courseId, couponCode } = req.body || {};
  if (!courseId) {
    throw new AppError("courseId is required", 400);
  }

  const course = await findPayableCourse(courseId);

  const existing = await EnrolledUser.findOne({
    userId: req.user._id,
    courseId: course._id,
    status: { $in: [...ACTIVE, "pending"] },
  });
  if (existing) {
    throw new AppError(
      existing.status === "pending"
        ? "Your payment is already pending admin approval"
        : "You are already enrolled in this course",
      409
    );
  }

  const pricing = await resolveCouponPricing(course, couponCode);

  if (pricing.finalPrice === 0) {
    const { enrollment } = await createPendingEnrollment(req.user, course, {
      amount: 0,
      couponCode: pricing.coupon?.code,
      discountAmount: pricing.discount,
      razorpayPaymentId: "free_coupon_or_course",
    });
    await PaymentTransaction.create({
      userId: req.user._id,
      courseId: course._id,
      enrollmentId: enrollment._id,
      amount: 0,
      currency: "INR",
      couponCode: pricing.coupon?.code,
      discountAmount: pricing.discount,
      paymentStatus: "PAYMENT_VERIFIED",
      approvalStatus: "PENDING_ADMIN_APPROVAL",
      verifiedAt: new Date(),
    });
    return res.status(201).json({
      success: true,
      free: true,
      pendingVerification: true,
      message: "Payment successful! Your enrollment is awaiting admin approval.",
      enrollment,
    });
  }

  const amount = toPaise(pricing.finalPrice);
  if (amount < 100) {
    throw new AppError("This course cannot be purchased online", 400);
  }

  const order = await getRazorpay().orders.create({
    amount,
    currency: "INR",
    receipt: `rcpt_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
    notes: {
      courseId: String(course._id),
      userId: String(req.user._id),
      couponCode: pricing.coupon?.code || "",
      discountAmount: String(pricing.discount || 0),
    },
  });

  await PaymentTransaction.create({
    userId: req.user._id,
    courseId: course._id,
    razorpayOrderId: order.id,
    amount: pricing.finalPrice,
    currency: order.currency || "INR",
    couponCode: pricing.coupon?.code,
    discountAmount: pricing.discount,
    paymentStatus: "CREATED",
    approvalStatus: "PENDING_ADMIN_APPROVAL",
  });

  res.status(200).json({
    success: true,
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    courseId: course._id,
    courseName: course.title,
    coursePrice: pricing.finalPrice,
    key: process.env.RAZORPAY_KEY_ID,
  });
});

// POST /api/v1/payment/verify
const verifyPayment = asyncHandler(async (req, res) => {
  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    courseId,
  } = req.body || {};

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !courseId) {
    throw new AppError("Missing required payment fields", 400);
  }

  // Idempotency: if already verified, return immediately without duplicate emails/enrollments
  const existingTx = await PaymentTransaction.findOne({ razorpayOrderId: razorpay_order_id, userId: req.user._id });
  if (existingTx && existingTx.paymentStatus === "PAYMENT_VERIFIED") {
    const existingEnr = await EnrolledUser.findById(existingTx.enrollmentId);
    return res.status(200).json({
      success: true,
      pendingVerification: existingTx.approvalStatus === "PENDING_ADMIN_APPROVAL",
      message: "Payment successful! Your enrollment is awaiting admin approval.",
      transaction: existingTx,
      enrollment: existingEnr,
    });
  }

  const rzp = getRazorpay();

  // 1. Verify HMAC signature
  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");
  const given = String(razorpay_signature);
  const signatureOk =
    expected.length === given.length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(given));
  if (!signatureOk) {
    if (existingTx) {
      existingTx.paymentStatus = "PAYMENT_FAILED";
      existingTx.failureReason = "Invalid payment signature";
      await existingTx.save().catch(() => {});
    }
    throw new AppError("Payment verification failed", 400);
  }

  const course = await findPayableCourse(courseId);

  // 2. Verify order belongs to this course + student + expected discounted amount
  const order = await rzp.orders.fetch(razorpay_order_id);
  const couponCode = order.notes?.couponCode || "";
  const discountAmount = Number(order.notes?.discountAmount) || 0;
  const expectedAmount = toPaise(Math.max(0, priceOf(course) - discountAmount));

  if (
    order.notes?.courseId !== String(course._id) ||
    order.notes?.userId !== String(req.user._id) ||
    order.amount !== expectedAmount
  ) {
    throw new AppError("Payment does not match this course", 400);
  }

  // 3. Verify payment captured in Razorpay
  const payment = await rzp.payments.fetch(razorpay_payment_id);
  if (payment.order_id !== razorpay_order_id || payment.amount !== expectedAmount || payment.status !== "captured") {
    if (existingTx) {
      existingTx.paymentStatus = "PAYMENT_FAILED";
      existingTx.failureReason = `Unexpected payment status: ${payment.status}`;
      await existingTx.save().catch(() => {});
    }
    throw new AppError("Payment is not completed", 400);
  }

  const finalAmount = round2(expectedAmount / 100);
  const { enrollment } = await createPendingEnrollment(req.user, course, {
    amount: finalAmount,
    couponCode: couponCode || undefined,
    discountAmount,
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
  });

  const tx = await PaymentTransaction.findOneAndUpdate(
    { razorpayOrderId: razorpay_order_id },
    {
      userId: req.user._id,
      courseId: course._id,
      enrollmentId: enrollment._id,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      amount: finalAmount,
      currency: order.currency || "INR",
      couponCode: couponCode || undefined,
      discountAmount,
      paymentStatus: "PAYMENT_VERIFIED",
      approvalStatus: "PENDING_ADMIN_APPROVAL",
      verifiedAt: new Date(),
    },
    { upsert: true, new: true }
  );

  res.status(201).json({
    success: true,
    pendingVerification: true,
    message: "Payment successful! Your enrollment is awaiting admin approval.",
    transaction: tx,
    enrollment,
  });
});

// POST /api/v1/payment/failed
const markPaymentFailed = asyncHandler(async (req, res) => {
  const { razorpay_order_id, reason } = req.body || {};
  if (razorpay_order_id) {
    await PaymentTransaction.updateOne(
      { razorpayOrderId: razorpay_order_id, userId: req.user._id, paymentStatus: { $ne: "PAYMENT_VERIFIED" } },
      { $set: { paymentStatus: "PAYMENT_FAILED", failureReason: String(reason || "Payment failed or cancelled").slice(0, 500) } }
    );
  }
  res.status(200).json({ success: true, message: "Payment failure recorded" });
});

// GET /api/v1/payment/history
const getPaymentHistory = asyncHandler(async (req, res) => {
  const enrollments = await EnrolledUser.find({ userId: req.user._id })
    .populate("courseId", "title slug price")
    .sort({ createdAt: -1 })
    .lean();

  const history = enrollments.map((e) => ({
    enrollmentId: e._id,
    course: e.courseId,
    status: e.status,
    approvalStatus: e.approvalStatus,
    amount: e.amount,
    razorpayOrderId: e.razorpayOrderId,
    razorpayPaymentId: e.razorpayPaymentId,
    enrolledAt: e.createdAt,
  }));

  res.status(200).json({
    success: true,
    count: history.length,
    history,
  });
});

module.exports = { createOrder, verifyPayment, markPaymentFailed, getPaymentHistory, applyCoupon };
