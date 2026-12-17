const mongoose = require("mongoose");
const PaymentTransaction = require("../models/paymentTransaction.model");
const EnrolledUser = require("../models/enrolledUser.model");
const Visiter = require("../models/Visiter.model");
const Course = require("../models/course.model");
const AppError = require("../utils/AppError");
const { assertId, escapeRegex, parsePagination, pageMeta } = require("../utils/helpers");
const { recordAudit } = require("../utils/audit");
const { logActivity } = require("../utils/activity");
const { notifyUser } = require("../services/notification.service");
const { sendMail } = require("../utils/mailer");
const { buildEnrollmentApprovedEmail, buildEnrollmentRejectedEmail } = require("../utils/paymentEmails");

// Helper to run an operation inside a MongoDB transaction when replica-set transactions are supported,
// falling back gracefully on standalone instances.
const withOptionalTransaction = async (fn) => {
  const session = await mongoose.startSession();
  try {
    let out;
    await session.withTransaction(async () => {
      out = await fn(session);
    });
    return out;
  } catch (err) {
    if (/Transaction numbers are only allowed on a replica set|does not support transactions/i.test(err.message || "")) {
      return fn(null);
    }
    throw err;
  } finally {
    session.endSession();
  }
};

// GET /api/v1/anmol/payment-requests
exports.listPaymentRequests = async (req, res, next) => {
  try {
    const paging = parsePagination(req.query, 15, 100);
    const filter = { paymentStatus: "PAYMENT_VERIFIED" };

    if (req.query.status && ["PENDING_ADMIN_APPROVAL", "APPROVED", "REJECTED"].includes(req.query.status)) {
      filter.approvalStatus = req.query.status;
    }

    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
      if (req.query.to) {
        const end = new Date(req.query.to);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    if (req.query.search && String(req.query.search).trim()) {
      const rx = new RegExp(escapeRegex(String(req.query.search).trim()), "i");
      const [users, courses] = await Promise.all([
        Visiter.find({ $or: [{ firstname: rx }, { lastname: rx }, { usermail: rx }] }).select("_id").lean(),
        Course.find({ title: rx }).select("_id").lean(),
      ]);
      filter.$or = [
        { userId: { $in: users.map((u) => u._id) } },
        { courseId: { $in: courses.map((c) => c._id) } },
        { razorpayOrderId: rx },
        { razorpayPaymentId: rx },
      ];
    }

    const [rows, total, pendingCount, approvedCount, rejectedCount] = await Promise.all([
      PaymentTransaction.find(filter)
        .sort({ createdAt: -1 })
        .skip(paging.skip)
        .limit(paging.limit)
        .populate("userId", "firstname lastname usermail")
        .populate("courseId", "title slug price")
        .populate("reviewedBy", "firstname lastname usermail")
        .lean(),
      PaymentTransaction.countDocuments(filter),
      PaymentTransaction.countDocuments({ paymentStatus: "PAYMENT_VERIFIED", approvalStatus: "PENDING_ADMIN_APPROVAL" }),
      PaymentTransaction.countDocuments({ paymentStatus: "PAYMENT_VERIFIED", approvalStatus: "APPROVED" }),
      PaymentTransaction.countDocuments({ paymentStatus: "PAYMENT_VERIFIED", approvalStatus: "REJECTED" }),
    ]);

    res.status(200).json({
      success: true,
      ...pageMeta(total, paging),
      counts: { pending: pendingCount, approved: approvedCount, rejected: rejectedCount },
      requests: rows.map((t) => ({
        id: t._id,
        student: t.userId ? {
          id: t.userId._id,
          name: `${t.userId.firstname || ""} ${t.userId.lastname || ""}`.trim() || "Student",
          email: t.userId.usermail,
        } : null,
        course: t.courseId ? {
          id: t.courseId._id,
          title: t.courseId.title,
          slug: t.courseId.slug,
          price: t.courseId.price,
        } : null,
        amount: t.amount,
        couponCode: t.couponCode || null,
        discountAmount: t.discountAmount || 0,
        razorpayOrderId: t.razorpayOrderId,
        razorpayPaymentId: t.razorpayPaymentId,
        paymentStatus: t.paymentStatus,
        approvalStatus: t.approvalStatus,
        rejectionReason: t.rejectionReason || "",
        verifiedAt: t.verifiedAt || t.createdAt,
        reviewedAt: t.reviewedAt || null,
        reviewedBy: t.reviewedBy ? `${t.reviewedBy.firstname || ""} ${t.reviewedBy.lastname || ""}`.trim() : null,
      })),
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/anmol/payment-requests/:id/approve
exports.approvePaymentRequest = async (req, res, next) => {
  try {
    assertId(req.params.id, "payment request id");

    const result = await withOptionalTransaction(async (session) => {
      const tx = await PaymentTransaction.findById(req.params.id).session(session);
      if (!tx) throw new AppError("Payment request not found", 404);
      if (tx.paymentStatus !== "PAYMENT_VERIFIED") {
        throw new AppError("Only verified payments can be approved", 409);
      }
      if (tx.approvalStatus === "APPROVED") {
        throw new AppError("This payment request has already been approved", 409);
      }
      if (tx.approvalStatus === "REJECTED") {
        throw new AppError("Rejected payment requests cannot be approved", 409);
      }

      const now = new Date();
      tx.approvalStatus = "APPROVED";
      tx.reviewedBy = req.user._id;
      tx.reviewedAt = now;
      await tx.save({ session });

      let enrollment = tx.enrollmentId
        ? await EnrolledUser.findById(tx.enrollmentId).session(session)
        : await EnrolledUser.findOne({ userId: tx.userId, courseId: tx.courseId }).session(session);

      if (enrollment) {
        enrollment.status = "active";
        enrollment.approvalStatus = "APPROVED";
        enrollment.reviewedBy = req.user._id;
        enrollment.reviewedAt = now;
        enrollment.rejectionReason = undefined;
        await enrollment.save({ session });
      } else {
        const created = await EnrolledUser.create([{
          userId: tx.userId,
          courseId: tx.courseId,
          status: "active",
          approvalStatus: "APPROVED",
          amount: tx.amount,
          couponCode: tx.couponCode,
          discountAmount: tx.discountAmount,
          razorpayOrderId: tx.razorpayOrderId,
          razorpayPaymentId: tx.razorpayPaymentId,
          reviewedBy: req.user._id,
          reviewedAt: now,
        }], session ? { session } : undefined);
        enrollment = created[0];
        tx.enrollmentId = enrollment._id;
        await tx.save({ session });
      }

      return { tx, enrollment };
    });

    const [student, course] = await Promise.all([
      Visiter.findById(result.tx.userId).select("firstname lastname usermail").lean(),
      Course.findById(result.tx.courseId).select("title slug").lean(),
    ]);

    const studentName = student ? `${student.firstname || ""} ${student.lastname || ""}`.trim() || "Learner" : "Learner";
    const courseTitle = course?.title || "your course";
    const siteUrl = (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim();
    const dashboardUrl = `${siteUrl}/student/courses`;

    if (student?._id) {
      logActivity("enrollment", `${studentName} approved for “${courseTitle}”`, "green", student._id);
      notifyUser(student._id, {
        type: "enrollment_approved",
        title: "Enrollment approved",
        message: `Your payment for ${courseTitle} has been approved. Start learning now!`,
        link: course?.slug ? `/course/${course.slug}/learn` : "/student/courses",
      });
    }

    await recordAudit(req, {
      action: "payment.approved",
      resourceType: "payment_transaction",
      resourceId: result.tx._id,
      summary: `Approved payment ${result.tx.razorpayPaymentId || result.tx._id} for ${student?.usermail || "student"} in “${courseTitle}”`,
    });

    if (student?.usermail) {
      const mail = buildEnrollmentApprovedEmail({ studentName, courseTitle, dashboardUrl });
      sendMail({ to: student.usermail, ...mail }).catch((err) => {
        console.error("Approval email failed:", err.message);
      });
    }

    res.status(200).json({
      success: true,
      message: "Payment approved and confirmation email sent",
      request: result.tx,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/anmol/payment-requests/:id/reject
exports.rejectPaymentRequest = async (req, res, next) => {
  try {
    assertId(req.params.id, "payment request id");
    const reason = String(req.body?.reason || "").trim().slice(0, 500);

    const result = await withOptionalTransaction(async (session) => {
      const tx = await PaymentTransaction.findById(req.params.id).session(session);
      if (!tx) throw new AppError("Payment request not found", 404);
      if (tx.paymentStatus !== "PAYMENT_VERIFIED") {
        throw new AppError("Only verified payments can be reviewed", 409);
      }
      if (tx.approvalStatus !== "PENDING_ADMIN_APPROVAL") {
        throw new AppError(`Payment request is already ${tx.approvalStatus.toLowerCase()}`, 409);
      }

      const now = new Date();
      tx.approvalStatus = "REJECTED";
      tx.reviewedBy = req.user._id;
      tx.reviewedAt = now;
      tx.rejectionReason = reason || "Payment could not be approved by administrator";
      await tx.save({ session });

      if (tx.enrollmentId) {
        await EnrolledUser.updateOne(
          { _id: tx.enrollmentId },
          {
            $set: {
              status: "cancelled",
              approvalStatus: "REJECTED",
              reviewedBy: req.user._id,
              reviewedAt: now,
              rejectionReason: tx.rejectionReason,
            },
          },
          session ? { session } : undefined
        );
      }

      return { tx };
    });

    const [student, course] = await Promise.all([
      Visiter.findById(result.tx.userId).select("firstname lastname usermail").lean(),
      Course.findById(result.tx.courseId).select("title slug").lean(),
    ]);

    const studentName = student ? `${student.firstname || ""} ${student.lastname || ""}`.trim() || "Learner" : "Learner";
    const courseTitle = course?.title || "your course";
    const siteUrl = (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim();

    if (student?._id) {
      notifyUser(student._id, {
        type: "enrollment_rejected",
        title: "Enrollment request rejected",
        message: `Your payment request for ${courseTitle} was rejected.${result.tx.rejectionReason ? ` Reason: ${result.tx.rejectionReason}` : ""}`,
        link: "/student/support",
      });
    }

    await recordAudit(req, {
      action: "payment.rejected",
      resourceType: "payment_transaction",
      resourceId: result.tx._id,
      summary: `Rejected payment ${result.tx.razorpayPaymentId || result.tx._id} for ${student?.usermail || "student"} in “${courseTitle}”`,
    });

    if (student?.usermail) {
      const mail = buildEnrollmentRejectedEmail({
        studentName,
        courseTitle,
        reason: result.tx.rejectionReason,
        supportUrl: `${siteUrl}/student/support`,
      });
      sendMail({ to: student.usermail, ...mail }).catch((err) => {
        console.error("Rejection email failed:", err.message);
      });
    }

    res.status(200).json({
      success: true,
      message: "Payment request rejected",
      request: result.tx,
    });
  } catch (error) {
    next(error);
  }
};
