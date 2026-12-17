const express = require("express");
const router = express.Router();

const admin = require("../controllers/admin.controller");
const adminCourse = require("../controllers/adminCourse.controller");
const adminCoupon = require("../controllers/adminCoupon.controller");
const adminModeration = require("../controllers/adminModeration.controller");
const adminAudit = require("../controllers/adminAudit.controller");
const adminSupport = require("../controllers/adminSupport.controller");
const adminAnnouncement = require("../controllers/adminAnnouncement.controller");
const adminRefund = require("../controllers/adminRefund.controller");
const adminAnalytics = require("../controllers/adminAnalytics.controller");
const adminNote = require("../controllers/adminNote.controller");
const adminPayment = require("../controllers/adminPayment.controller");
const { validateBody } = require("../middlewares/validate.middleware");
const { couponCreate, couponUpdate, couponStatus, couponPreview } = require("../validators/adminCoupon.schema");
const phase5 = require("../validators/phase5.schema");

const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/role.middleware");
const { thumbnailUpload, verifyThumbnailContent } = require("../utils/thumbnailUpload");

// every admin route needs a logged-in admin
router.use(protect, authorizeRoles("admin"));

// ================= DASHBOARD =================
router.get("/dashboard", admin.getDashboard);
router.get("/activity", admin.getActivity);

// ================= USERS =================
router.get("/users", admin.getAllUsers);
router.get("/users/export", admin.exportUsers);        // CSV
router.get("/users/:id", admin.getUserById);
router.post("/users", admin.createUser);
router.put("/users/:id", admin.updateUser);
router.put("/user/block/:id", admin.blockUser);
router.post("/user/block/:id", admin.blockUser);
router.put("/users/:id/block", admin.blockUser);
router.post("/users/:id/block", admin.blockUser);
router.put("/user/unblock/:id", admin.unblockUser);
router.post("/user/unblock/:id", admin.unblockUser);
router.put("/users/:id/unblock", admin.unblockUser);
router.post("/users/:id/unblock", admin.unblockUser);

// ================= INSTRUCTORS =================
router.get("/instructors", admin.getAllInstructors);
router.get("/instructors/pending", admin.getPendingInstructors);
router.put("/instructor/approve/:id", admin.approveInstructor);
router.post("/instructor/approve/:id", admin.approveInstructor);
router.put("/instructors/:id/approve", admin.approveInstructor);
router.post("/instructors/:id/approve", admin.approveInstructor);
router.put("/instructor/reject/:id", admin.rejectInstructor);
router.post("/instructor/reject/:id", admin.rejectInstructor);
router.put("/instructors/:id/reject", admin.rejectInstructor);
router.post("/instructors/:id/reject", admin.rejectInstructor);

// ================= COURSES =================
router.get("/courses", adminCourse.getCourses);
router.post("/courses", adminCourse.createCourse);
router.get("/courses/:id", adminCourse.getCourse);
router.put("/courses/:id", adminCourse.updateCourse);
router.delete("/courses/:id", adminCourse.deleteCourse);
router.put("/courses/:id/publish", adminCourse.publishCourse);
router.post("/courses/:id/publish", adminCourse.publishCourse);
router.patch("/courses/:id/publish", adminCourse.publishCourse);
router.put("/courses/:id/unpublish", adminCourse.unpublishCourse);
router.post("/courses/:id/unpublish", adminCourse.unpublishCourse);
router.patch("/courses/:id/unpublish", adminCourse.unpublishCourse);
router.post("/courses/:id/thumbnail", thumbnailUpload, verifyThumbnailContent, adminCourse.uploadThumbnail);

// lectures of a course
router.get("/courses/:id/lectures", adminCourse.getLectures);
router.post("/courses/:id/lectures", adminCourse.createLecture);
router.put("/lectures/:lectureId", adminCourse.updateLecture);
router.delete("/lectures/:lectureId", adminCourse.deleteLecture);

// assignments of a course + grading
router.get("/assignments", adminCourse.getAssignments);
router.post("/courses/:id/assignments", adminCourse.createAssignment);
router.put("/assignments/:assignmentId", adminCourse.updateAssignment);
router.delete("/assignments/:assignmentId", adminCourse.deleteAssignment);
router.get("/assignments/:assignmentId/submissions", adminCourse.getSubmissions);
router.put("/submissions/:submissionId/grade", adminCourse.gradeSubmission);

// ================= ENROLLMENTS =================
router.get("/enrollments", admin.getAllEnrollments);
router.get("/enrollments/export", admin.exportEnrollments); // CSV
router.put("/enrollments/:id/verify", admin.verifyEnrollment);
router.put("/enrollments/:id/cancel", admin.cancelEnrollment);
router.put("/enrollments/:id/status", admin.updateEnrollmentStatus);

// ================= PAYMENT REQUESTS =================
router.get("/payment-requests", adminPayment.listPaymentRequests);
router.post("/payment-requests/:id/approve", adminPayment.approvePaymentRequest);
router.post("/payment-requests/:id/reject", adminPayment.rejectPaymentRequest);

// course moderation (admin only; every action is written to the audit log)
router.get("/moderation/overview", adminModeration.moderationOverview);
router.get("/moderation/courses", adminModeration.listModerationCourses);
router.get("/courses/:id/instructor", adminModeration.courseInstructor);
router.get("/courses/:id/moderation-history", adminModeration.moderationHistory);
router.post("/courses/:id/suspend", adminModeration.suspendCourse);
router.post("/courses/:id/restore", adminModeration.restoreCourse);
router.post("/courses/:id/reject", adminModeration.rejectCourse);

// coupons
router.get("/coupons", adminCoupon.listCoupons);
router.post("/coupons", validateBody(couponCreate), adminCoupon.createCoupon);
router.post("/coupons/preview", validateBody(couponPreview), adminCoupon.previewCoupon);
router.get("/coupons/:id", adminCoupon.getCoupon);
router.put("/coupons/:id", validateBody(couponUpdate), adminCoupon.updateCoupon);
router.patch("/coupons/:id/status", validateBody(couponStatus), adminCoupon.setCouponStatus);
router.delete("/coupons/:id", adminCoupon.deleteCoupon);

// audit trail (read-only; there are no routes that change or remove entries)
router.get("/audit-logs", adminAudit.listAuditLogs);

// review queue (uses the existing instructor approve/reject and course restore/reject endpoints to decide)
router.get("/review-queue", adminModeration.reviewQueue);

// support tickets
router.get("/support/overview", adminSupport.overview);
router.get("/support/tickets", adminSupport.listTickets);
router.get("/support/tickets/:id", adminSupport.getTicket);
router.patch("/support/tickets/:id", validateBody(phase5.adminTicketUpdate), adminSupport.updateTicket);
router.post("/support/tickets/:id/messages", validateBody(phase5.ticketReply), adminSupport.replyToTicket);

// platform announcements
router.get("/announcements", adminAnnouncement.list);
router.post("/announcements", validateBody(phase5.announcementCreate), adminAnnouncement.create);
router.put("/announcements/:id", validateBody(phase5.announcementUpdate), adminAnnouncement.update);
router.patch("/announcements/:id/status", validateBody(phase5.announcementStatus), adminAnnouncement.setStatus);
router.delete("/announcements/:id", adminAnnouncement.remove);
router.get("/announcements/:id/history", adminAnnouncement.history);

// refund records (decisions only; no money movement)
router.get("/refunds/overview", adminRefund.overview);
router.get("/refunds", adminRefund.list);
router.get("/refunds/:id", adminRefund.getOne);
router.post("/refunds/:id/approve", validateBody(phase5.refundApprove), adminRefund.approve);
router.post("/refunds/:id/reject", validateBody(phase5.refundReject), adminRefund.reject);
router.post("/refunds/:id/settlement", validateBody(phase5.refundSettlement), adminRefund.recordSettlement);

// revenue analytics and platform reports
router.get("/analytics/revenue", adminAnalytics.revenue);
router.get("/analytics/revenue/export", adminAnalytics.revenueExport);
router.get("/reports", adminAnalytics.report);
router.get("/reports/export", adminAnalytics.reportExport);

// ================= SETTINGS =================
router.get("/settings", admin.getSettings);
router.put("/settings", admin.updateSettings);

// ================= PERSONAL NOTES =================
router.get("/notes", adminNote.listNotes);
router.post("/notes", adminNote.createNote);
router.put("/notes/:id", adminNote.updateNote);
router.delete("/notes/:id", adminNote.deleteNote);

module.exports = router;
