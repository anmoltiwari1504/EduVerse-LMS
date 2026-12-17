// Student refund REQUESTS. Submitting creates a record only. Nothing is refunded from here.
const EnrolledUser = require("../models/enrolledUser.model");
const RefundRequest = require("../models/refundRequest.model");
const AppError = require("../utils/AppError");
const { notifyRole } = require("../services/notification.service");
const { evaluateForEnrollment } = require("../services/refund.service");
const { assertId, parsePagination, pageMeta } = require("../utils/helpers");

const STATUS_NOTE = {
  requested: "Waiting for review",
  approved: "Approved. Any return of money is handled and recorded separately by EduVerse.",
  rejected: "Not approved",
};

const present = (r) => ({
  id: r._id,
  course: r.courseId ? { id: r.courseId._id || r.courseId, title: r.courseId.title || "Course" } : null,
  amount: r.amount,
  reason: r.reason,
  status: r.status,
  statusNote: STATUS_NOTE[r.status],
  decisionNote: r.decisionNote || "",
  decidedAt: r.decidedAt || null,
  createdAt: r.createdAt,
  settlementRecorded: r.settlement?.status === "recorded",
  history: (r.history || []).map((h) => ({ action: h.action, note: h.note || "", at: h.at })),
});

// GET /student/refunds/eligible — paid enrolments with the rule checks for each
exports.listEligible = async (req, res, next) => {
  try {
    const enrolls = await EnrolledUser.find({ userId: req.user._id, amount: { $gt: 0 }, status: { $ne: "cancelled" } })
      .populate("courseId", "title")
      .sort({ createdAt: -1 })
      .lean();
    const items = [];
    for (const e of enrolls) {
      const evaluation = await evaluateForEnrollment(e);
      items.push({
        enrollmentId: e._id,
        course: { id: e.courseId?._id || e.courseId, title: e.courseId?.title || "Course" },
        amount: e.amount,
        purchasedAt: e.createdAt,
        eligible: evaluation.eligible,
        checks: evaluation.checks.map((c) => ({ label: c.label, pass: c.pass })),
        daysSincePurchase: evaluation.daysSincePurchase,
        progressPercent: evaluation.progressPercent,
        windowDays: evaluation.windowDays,
        maxProgressPercent: evaluation.maxProgressPercent,
      });
    }
    res.status(200).json({ success: true, enrollments: items });
  } catch (error) {
    next(error);
  }
};

// GET /student/refunds
exports.listMyRefunds = async (req, res, next) => {
  try {
    const paging = parsePagination(req.query, 10);
    const filter = { userId: req.user._id };
    const [rows, total] = await Promise.all([
      RefundRequest.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit).populate("courseId", "title").lean(),
      RefundRequest.countDocuments(filter),
    ]);
    res.status(200).json({ success: true, ...pageMeta(total, paging), refunds: rows.map(present) });
  } catch (error) {
    next(error);
  }
};

// POST /student/refunds  { enrollmentId, reason }
exports.requestRefund = async (req, res, next) => {
  try {
    const { enrollmentId, reason } = req.body;
    assertId(enrollmentId, "enrolment id");
    const enrollment = await EnrolledUser.findOne({ _id: enrollmentId, userId: req.user._id });
    if (!enrollment) throw new AppError("Enrolment not found", 404);

    const evaluation = await evaluateForEnrollment(enrollment);
    if (!evaluation.eligible) {
      throw new AppError(`This enrolment is not eligible for a refund request: ${evaluation.failedChecks.join("; ")}`, 409);
    }

    let record;
    try {
      record = await RefundRequest.create({
        enrollmentId: enrollment._id,
        userId: req.user._id,
        courseId: enrollment.courseId,
        amount: enrollment.amount,
        reason,
        status: "requested",
        eligibility: evaluation,
        history: [{ action: "requested", byId: req.user._id, byRole: req.user.role, at: new Date() }],
      });
    } catch (err) {
      if (err && err.code === 11000) throw new AppError("A refund request for this enrolment is already open", 409);
      throw err;
    }

    notifyRole("admin", { type: "refund_request", title: "New refund request", message: `Amount ${enrollment.amount}`, link: "/anmol/refunds" });
    res.status(201).json({ success: true, message: "Refund request submitted. You will be notified of the decision.", refund: present(record) });
  } catch (error) {
    next(error);
  }
};
