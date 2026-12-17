// Admin review of refund REQUESTS. These endpoints record decisions only.
// They never call a payment provider, never move money and never cancel or change the enrolment.
const RefundRequest = require("../models/refundRequest.model");
const EnrolledUser = require("../models/enrolledUser.model");
const AppError = require("../utils/AppError");
const { recordAudit } = require("../utils/audit");
const { notifyUser } = require("../services/notification.service");
const { evaluateForEnrollment } = require("../services/refund.service");
const { assertId, parsePagination, pageMeta } = require("../utils/helpers");
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const NO_MONEY_MOVED = "This records a decision only. EduVerse does not send money from this screen; any return of money is handled and recorded separately.";

const person = (u) => (u ? { id: u._id, name: `${u.firstname || ""} ${u.lastname || ""}`.trim(), email: u.usermail } : null);

const present = (r) => ({
  id: r._id,
  student: person(r.userId),
  course: r.courseId ? { id: r.courseId._id || r.courseId, title: r.courseId.title || "Course" } : null,
  enrollmentId: r.enrollmentId,
  amount: r.amount,
  reason: r.reason,
  status: r.status,
  decisionNote: r.decisionNote || "",
  decidedAt: r.decidedAt || null,
  overridden: !!r.overridden,
  eligibleAtRequest: r.eligibility || null,
  settlement: {
    status: r.settlement?.status || "not_recorded",
    reference: r.settlement?.reference || "",
    note: r.settlement?.note || "",
    recordedAt: r.settlement?.recordedAt || null,
  },
  history: (r.history || []).map((h) => ({ action: h.action, note: h.note || "", at: h.at, byRole: h.byRole })),
  createdAt: r.createdAt,
});

const findRefund = async (id) => {
  assertId(id, "refund id");
  const r = await RefundRequest.findById(id);
  if (!r) throw new AppError("Refund request not found", 404);
  return r;
};

// GET /anmol/refunds/overview
exports.overview = async (req, res, next) => {
  try {
    const rows = await RefundRequest.find().select("status amount settlement.status").lean();
    const of = (s) => rows.filter((r) => r.status === s);
    const sum = (list) => round2(list.reduce((s, r) => s + (Number(r.amount) || 0), 0));
    res.status(200).json({
      success: true,
      overview: {
        requested: { count: of("requested").length, amount: sum(of("requested")) },
        approved: { count: of("approved").length, amount: sum(of("approved")) },
        rejected: { count: of("rejected").length },
        settlementRecorded: { count: of("approved").filter((r) => r.settlement?.status === "recorded").length, amount: sum(of("approved").filter((r) => r.settlement?.status === "recorded")) },
      },
      note: NO_MONEY_MOVED,
    });
  } catch (error) {
    next(error);
  }
};

// GET /anmol/refunds?status=&courseId=&page=&limit=
exports.list = async (req, res, next) => {
  try {
    const paging = parsePagination(req.query, 15);
    const filter = {};
    if (["requested", "approved", "rejected"].includes(req.query.status)) filter.status = req.query.status;
    if (req.query.courseId) filter.courseId = assertId(req.query.courseId, "course id");
    const [rows, total] = await Promise.all([
      RefundRequest.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit)
        .populate("userId", "firstname lastname usermail")
        .populate("courseId", "title")
        .lean(),
      RefundRequest.countDocuments(filter),
    ]);
    res.status(200).json({ success: true, ...pageMeta(total, paging), refunds: rows.map(present) });
  } catch (error) {
    next(error);
  }
};

// GET /anmol/refunds/:id — includes a live re-check of the rules for review
exports.getOne = async (req, res, next) => {
  try {
    assertId(req.params.id, "refund id");
    const r = await RefundRequest.findById(req.params.id)
      .populate("userId", "firstname lastname usermail")
      .populate("courseId", "title")
      .lean();
    if (!r) throw new AppError("Refund request not found", 404);

    const enrollment = await EnrolledUser.findById(r.enrollmentId).lean();
    let currentEligibility = null;
    let enrollmentStatus = null;
    if (enrollment) {
      currentEligibility = await evaluateForEnrollment(enrollment, r._id);
      enrollmentStatus = { status: enrollment.status, amount: enrollment.amount };
    }
    res.status(200).json({
      success: true,
      refund: { ...present(r), currentEligibility, enrollmentStatus },
      note: NO_MONEY_MOVED,
    });
  } catch (error) {
    next(error);
  }
};

const recordDecision = (r, { action, byId, byRole, note }) => {
  r.history.push({ action, byId, byRole, note: note || "", at: new Date() });
};

// POST /anmol/refunds/:id/approve  { note?, override? }
exports.approve = async (req, res, next) => {
  try {
    const r = await findRefund(req.params.id);
    if (r.status !== "requested") throw new AppError(`Only open requests can be approved (this one is ${r.status})`, 409);

    const enrollment = await EnrolledUser.findById(r.enrollmentId).lean();
    if (!enrollment) throw new AppError("The enrolment for this request no longer exists", 409);

    const evaluation = await evaluateForEnrollment(enrollment, r._id);
    const override = req.body.override === true;
    if (!evaluation.eligible && !override) {
      throw new AppError(`Not eligible under current rules: ${evaluation.failedChecks.join("; ")}. Tick override and give a reason to approve anyway.`, 409);
    }
    if (override && (req.body.note || "").trim().length < 10) {
      throw new AppError("An override needs a reason of at least 10 characters", 400);
    }

    r.status = "approved";
    r.decidedBy = req.user._id;
    r.decidedAt = new Date();
    r.decisionNote = req.body.note || "";
    r.overridden = override && !evaluation.eligible;
    r.eligibility = evaluation;
    recordDecision(r, { action: r.overridden ? "approved_with_override" : "approved", byId: req.user._id, byRole: "admin", note: r.decisionNote });
    await r.save();

    await recordAudit(req, {
      action: "refund.approved", resourceType: "refund", resourceId: r._id,
      summary: `Approved refund request (amount ${r.amount})`,
      details: { amount: r.amount, overridden: r.overridden, failedChecks: evaluation.failedChecks },
    });
    notifyUser(r.userId, {
      type: "refund_update",
      title: "Your refund request was approved",
      message: "Approval records the decision. Any return of money is handled and recorded separately by the EduVerse team.",
      link: "/student/refunds",
    });

    res.status(200).json({ success: true, message: "Refund request approved (decision recorded)", moneyMoved: false, refund: { id: r._id, status: r.status }, note: NO_MONEY_MOVED });
  } catch (error) {
    next(error);
  }
};

// POST /anmol/refunds/:id/reject  { note }
exports.reject = async (req, res, next) => {
  try {
    const r = await findRefund(req.params.id);
    if (r.status !== "requested") throw new AppError(`Only open requests can be rejected (this one is ${r.status})`, 409);
    r.status = "rejected";
    r.decidedBy = req.user._id;
    r.decidedAt = new Date();
    r.decisionNote = req.body.note;
    recordDecision(r, { action: "rejected", byId: req.user._id, byRole: "admin", note: req.body.note });
    await r.save();

    await recordAudit(req, {
      action: "refund.rejected", resourceType: "refund", resourceId: r._id,
      summary: `Rejected refund request (amount ${r.amount})`, details: { amount: r.amount },
    });
    notifyUser(r.userId, {
      type: "refund_update",
      title: "Your refund request was not approved",
      message: req.body.note,
      link: "/student/refunds",
    });
    res.status(200).json({ success: true, message: "Refund request rejected", moneyMoved: false, refund: { id: r._id, status: r.status } });
  } catch (error) {
    next(error);
  }
};

// POST /anmol/refunds/:id/settlement  { reference, note? }
// Records that a return of money was made OUTSIDE this system. It does not send any money.
exports.recordSettlement = async (req, res, next) => {
  try {
    const r = await findRefund(req.params.id);
    if (r.status !== "approved") throw new AppError("Settlement can only be recorded for approved refunds", 409);
    if (r.settlement?.status === "recorded") throw new AppError("Settlement is already recorded for this refund", 409);

    r.settlement = {
      status: "recorded",
      reference: req.body.reference,
      note: req.body.note || "",
      recordedBy: req.user._id,
      recordedAt: new Date(),
    };
    recordDecision(r, { action: "settlement_recorded", byId: req.user._id, byRole: "admin", note: req.body.note || "" });
    await r.save();

    await recordAudit(req, {
      action: "refund.settlement_recorded", resourceType: "refund", resourceId: r._id,
      summary: `Recorded settlement for refund (amount ${r.amount})`,
      details: { amount: r.amount, reference: req.body.reference },
    });
    notifyUser(r.userId, {
      type: "refund_update",
      title: "Your refund has been settled",
      message: "The EduVerse team has recorded that your approved refund was settled.",
      link: "/student/refunds",
    });
    res.status(200).json({ success: true, message: "Settlement recorded (no money was sent by EduVerse)", refund: { id: r._id, settlement: r.settlement.status } });
  } catch (error) {
    next(error);
  }
};
