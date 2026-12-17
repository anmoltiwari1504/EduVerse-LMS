const Lecture = require("../models/lecture.model");
const RefundRequest = require("../models/refundRequest.model");

// Policy values. Overridable with environment variables (names only; values live in the backend .env).
const windowDays = () => Number(process.env.REFUND_WINDOW_DAYS) || 7;
const maxProgressPercent = () => Number(process.env.REFUND_MAX_PROGRESS_PERCENT) || 20;

// Pure rule check. Returns each rule with pass/fail so the reviewer can see exactly why a request is ineligible.
const evaluateRefund = ({ enrollment, lectureCount, blockingRequest, now = new Date() }) => {
  const days = (now - new Date(enrollment.createdAt)) / 86400000;
  const done = (enrollment.completedLectures || []).length;
  const progress = lectureCount ? Math.min(100, Math.round((done / lectureCount) * 100)) : 0;
  const window = windowDays();
  const maxProgress = maxProgressPercent();
  const checks = [
    { key: "paid", label: "Paid enrolment", pass: (Number(enrollment.amount) || 0) > 0 },
    { key: "active", label: "Enrolment is not cancelled", pass: enrollment.status !== "cancelled" },
    { key: "window", label: `Requested within ${window} days of purchase`, pass: days <= window },
    { key: "progress", label: `Less than ${maxProgress}% of lectures completed`, pass: progress < maxProgress },
    { key: "noOpen", label: "No open or approved refund already exists", pass: !blockingRequest },
  ];
  return {
    eligible: checks.every((c) => c.pass),
    checks,
    failedChecks: checks.filter((c) => !c.pass).map((c) => c.label),
    daysSincePurchase: Math.round(days * 10) / 10,
    progressPercent: progress,
    lectureCount,
    windowDays: window,
    maxProgressPercent: maxProgress,
    evaluatedAt: now,
  };
};

const hasBlockingRequest = (enrollmentId, excludeId) => {
  const filter = { enrollmentId, status: { $in: ["requested", "approved"] } };
  if (excludeId) filter._id = { $ne: excludeId };
  return RefundRequest.exists(filter);
};

// Full evaluation for one enrolment, reading live lecture and refund data.
const evaluateForEnrollment = async (enrollment, excludeRequestId) => {
  const [lectureCount, blocking] = await Promise.all([
    Lecture.countDocuments({ courseId: enrollment.courseId?._id || enrollment.courseId }),
    hasBlockingRequest(enrollment._id, excludeRequestId),
  ]);
  return evaluateRefund({ enrollment, lectureCount, blockingRequest: !!blocking });
};

module.exports = { evaluateRefund, evaluateForEnrollment, windowDays, maxProgressPercent };
