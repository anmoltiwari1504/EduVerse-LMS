const crypto = require("crypto");
const mongoose = require("mongoose");
const Razorpay = require("razorpay");

const Course = require("../models/course.model.js");
const EnrolledUser = require("../models/enrolledUser.model.js");
const AppError = require("../utils/AppError.js");
const asyncHandler = require("../middlewares/asyncHandler.js");

const ACTIVE = ["active", "completed"];

// Razorpay keys come only from the environment (never hard-coded)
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

// Course by Mongo ID or slug; must be published for students to buy it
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
const toPaise = (course) => Math.round(priceOf(course) * 100);

// Testing shortcut: PAYMENT_TEST_FREE=true skips the real charge.
// It works only with Razorpay TEST keys (rzp_test_...), so it can never run with live keys.
const isTestFree = () =>
  process.env.PAYMENT_TEST_FREE === "true" && /^rzp_test_/.test(process.env.RAZORPAY_KEY_ID || "");

// Creates the enrollment, or re-activates a cancelled/pending one. Returns { enrollment, created }.
const activateEnrollment = async (userId, course, paid = {}) => {
  const existing = await EnrolledUser.findOne({ userId, courseId: course._id });
  if (existing && ACTIVE.includes(existing.status)) {
    return { enrollment: existing, created: false };
  }

  const data = { status: "active", amount: priceOf(course), lastAccessedAt: new Date(), ...paid };
  try {
    const enrollment = existing
      ? await EnrolledUser.findByIdAndUpdate(existing._id, data, { new: true })
      : await EnrolledUser.create({ userId, courseId: course._id, ...data });
    return { enrollment, created: true };
  } catch (err) {
    // two requests raced: the unique (userId, courseId) index rejected the second one
    if (err.code === 11000) {
      const winner = await EnrolledUser.findOne({ userId, courseId: course._id });
      return { enrollment: winner, created: false };
    }
    throw err;
  }
};

// POST /api/v1/payment/order
const createOrder = asyncHandler(async (req, res) => {
  const { courseId } = req.body;
  if (!courseId) {
    throw new AppError("courseId is required", 400);
  }

  const course = await findPayableCourse(courseId);

  const existing = await EnrolledUser.findOne({
    userId: req.user._id,
    courseId: course._id,
    status: { $in: ACTIVE },
  });
  if (existing) {
    throw new AppError("You are already enrolled in this course", 409);
  }

  // testing: enroll straight away, no Razorpay charge
  if (isTestFree()) {
    const { enrollment } = await activateEnrollment(req.user._id, course, { razorpayPaymentId: "test_free" });
    return res.status(201).json({
      success: true,
      free: true,
      message: "Enrolled (test mode, no payment taken)",
      enrollment,
    });
  }

  const amount = toPaise(course);
  if (amount < 100) {
    throw new AppError("This course cannot be purchased online", 400);
  }

  // notes are stored on the Razorpay order by the server, so verify can check them later
  const order = await getRazorpay().orders.create({
    amount,
    currency: "INR",
    receipt: `rcpt_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
    notes: {
      courseId: String(course._id),
      userId: String(req.user._id),
    },
  });

  res.status(200).json({
    success: true,
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    courseId: course._id,
    courseName: course.title,
    coursePrice: priceOf(course),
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
  } = req.body;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !courseId) {
    throw new AppError("Missing required payment fields", 400);
  }

  const rzp = getRazorpay(); // also makes sure the secret is configured

  // 1. signature must match this order + payment (constant-time compare)
  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");
  const given = String(razorpay_signature);
  const signatureOk =
    expected.length === given.length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(given));
  if (!signatureOk) {
    throw new AppError("Payment verification failed", 400);
  }

  const course = await findPayableCourse(courseId);
  const amount = toPaise(course);

  // 2. the order must have been created for THIS course, by THIS student, at THIS price
  const order = await rzp.orders.fetch(razorpay_order_id);
  if (
    order.notes?.courseId !== String(course._id) ||
    order.notes?.userId !== String(req.user._id) ||
    order.amount !== amount
  ) {
    throw new AppError("Payment does not match this course", 400);
  }

  // 3. the money must actually be captured
  const payment = await rzp.payments.fetch(razorpay_payment_id);
  if (payment.order_id !== razorpay_order_id || payment.amount !== amount || payment.status !== "captured") {
    throw new AppError("Payment is not completed", 400);
  }

  // 4. idempotent: a repeated verify (retry / double click) never creates a second enrollment
  const { enrollment, created } = await activateEnrollment(req.user._id, course, {
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
  });
  if (!created) {
    return res.status(200).json({ success: true, message: "Already enrolled in this course", enrollment });
  }

  res.status(201).json({
    success: true,
    message: "Enrollment successful",
    enrollment,
  });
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

module.exports = { createOrder, verifyPayment, getPaymentHistory };
