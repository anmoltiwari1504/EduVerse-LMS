const Course = require("../models/course.model");
const Visiter = require("../models/Visiter.model");
const AuditLog = require("../models/auditLog.model");
const AppError = require("../utils/AppError");
const { recordAudit } = require("../utils/audit");
const { notifyUser } = require("../services/notification.service");
const { studentCounts, lectureCounts } = require("../services/course.service");
const { assertId, escapeRegex, parsePagination, pageMeta } = require("../utils/helpers");

const MODERATION_ACTIONS = ["course.suspended", "course.restored", "course.rejected", "course.published", "course.unpublished"];

const findCourse = async (id) => {
  assertId(id, "course id");
  const course = await Course.findById(id);
  if (!course) throw new AppError("Course not found", 404);
  return course;
};

// GET /admin/moderation/courses?status=all|published|draft|suspended&search=&page=&limit=
exports.listModerationCourses = async (req, res, next) => {
  try {
    const paging = parsePagination(req.query, 12);
    const filter = {};
    if (req.query.status === "published") filter.isPublished = true;
    if (req.query.status === "draft") Object.assign(filter, { isPublished: false, moderationStatus: "active" });
    if (req.query.status === "suspended") filter.moderationStatus = "suspended";
    if (req.query.search) {
      const rx = new RegExp(escapeRegex(String(req.query.search).trim()), "i");
      filter.$or = [{ title: rx }, { instructor: rx }];
    }

    const [courses, total] = await Promise.all([
      Course.find(filter).sort({ updatedAt: -1 }).skip(paging.skip).limit(paging.limit)
        .populate("instructorId", "firstname lastname usermail status approvedAt")
        .lean(),
      Course.countDocuments(filter),
    ]);

    const ids = courses.map((c) => c._id);
    const [students, lessons] = await Promise.all([studentCounts(ids), lectureCounts(ids)]);

    res.status(200).json({
      success: true,
      ...pageMeta(total, paging),
      courses: courses.map((c) => ({
        id: c._id,
        title: c.title,
        slug: c.slug,
        category: c.category,
        price: c.price,
        isPublished: c.isPublished,
        moderationStatus: c.moderationStatus || "active",
        students: students.get(String(c._id)) || 0,
        lessons: lessons.get(String(c._id)) || 0,
        instructor: c.instructorId
          ? {
              id: c.instructorId._id,
              name: `${c.instructorId.firstname} ${c.instructorId.lastname}`,
              email: c.instructorId.usermail,
              status: c.instructorId.status,
              approvedAt: c.instructorId.approvedAt || null,
            }
          : { id: null, name: c.instructor, email: null, status: null, approvedAt: null },
        updatedAt: c.updatedAt,
      })),
    });
  } catch (error) {
    next(error);
  }
};

// GET /admin/moderation/overview — counts for the dashboard
exports.moderationOverview = async (req, res, next) => {
  try {
    const [published, drafts, suspended] = await Promise.all([
      Course.countDocuments({ isPublished: true }),
      Course.countDocuments({ isPublished: false, moderationStatus: "active" }),
      Course.countDocuments({ moderationStatus: "suspended" }),
    ]);
    res.status(200).json({ success: true, overview: { published, drafts, suspended } });
  } catch (error) {
    next(error);
  }
};

const reasonFrom = (body, required) => {
  const reason = String(body?.reason || "").trim();
  if (required && reason.length < 5) throw new AppError("Give a reason of at least 5 characters", 400);
  if (reason.length > 1000) throw new AppError("Reason must be 1000 characters or fewer", 400);
  return reason;
};

const notifyInstructor = (course, title, message) => {
  if (course.instructorId) {
    notifyUser(course.instructorId, { type: "course_moderation", title, message, link: "/instructor/courses" });
  }
};

// POST /admin/courses/:id/suspend  { reason }
exports.suspendCourse = async (req, res, next) => {
  try {
    const course = await findCourse(req.params.id);
    if (course.moderationStatus === "suspended") throw new AppError("Course is already suspended", 409);
    const reason = reasonFrom(req.body, true);

    course.moderationStatus = "suspended";
    course.isPublished = false;
    await course.save();

    await recordAudit(req, {
      action: "course.suspended", resourceType: "course", resourceId: course._id,
      summary: `Suspended “${course.title}”`, details: { reason },
    });
    notifyInstructor(course, "Your course was suspended", `“${course.title}” was suspended by the platform. Reason: ${reason}`);

    res.status(200).json({ success: true, message: "Course suspended and unpublished", course });
  } catch (error) {
    next(error);
  }
};

// POST /admin/courses/:id/restore  { reason? }  — lifts a suspension; the course stays unpublished until published again
exports.restoreCourse = async (req, res, next) => {
  try {
    const course = await findCourse(req.params.id);
    if (course.moderationStatus !== "suspended") throw new AppError("Course is not suspended", 409);
    const reason = reasonFrom(req.body, false);

    course.moderationStatus = "active";
    await course.save();

    await recordAudit(req, {
      action: "course.restored", resourceType: "course", resourceId: course._id,
      summary: `Restored “${course.title}” from suspension`, details: { reason },
    });
    notifyInstructor(course, "Your course suspension was lifted", `“${course.title}” can be published again.`);

    res.status(200).json({ success: true, message: "Suspension lifted. Publish the course again when ready.", course });
  } catch (error) {
    next(error);
  }
};

// POST /admin/courses/:id/reject  { reason }  — removes a course from the catalogue with a written reason
exports.rejectCourse = async (req, res, next) => {
  try {
    const course = await findCourse(req.params.id);
    if (course.moderationStatus === "suspended") throw new AppError("Suspended courses are handled by restore", 409);
    const reason = reasonFrom(req.body, true);

    const wasPublished = course.isPublished;
    course.isPublished = false;
    await course.save();

    await recordAudit(req, {
      action: "course.rejected", resourceType: "course", resourceId: course._id,
      summary: `Rejected “${course.title}”`, details: { reason, wasPublished },
    });
    notifyInstructor(course, "Your course was not approved", `“${course.title}” was removed from the catalogue. Reason: ${reason}`);

    res.status(200).json({ success: true, message: "Course rejected and unpublished", course });
  } catch (error) {
    next(error);
  }
};

// GET /admin/courses/:id/moderation-history
exports.moderationHistory = async (req, res, next) => {
  try {
    assertId(req.params.id, "course id");
    const rows = await AuditLog.find({ resourceType: "course", resourceId: req.params.id, action: { $in: MODERATION_ACTIONS } })
      .sort({ createdAt: -1 }).limit(200).lean();
    res.status(200).json({ success: true, count: rows.length, history: rows });
  } catch (error) {
    next(error);
  }
};

// GET /admin/review-queue — items waiting for an admin decision. Decisions use the existing endpoints:
// instructor approve/reject (/instructor/approve|reject/:id) and course restore/reject (/courses/:id/restore|reject).
exports.reviewQueue = async (req, res, next) => {
  try {
    const [applications, suspended] = await Promise.all([
      Visiter.find({ role: "instructor", status: "pending" })
        .sort({ createdAt: 1 })
        .select("firstname lastname usermail collegename expertise createdAt")
        .lean(),
      Course.find({ moderationStatus: "suspended" })
        .sort({ updatedAt: -1 })
        .populate("instructorId", "firstname lastname usermail")
        .lean(),
    ]);
    const suspendedIds = suspended.map((c) => String(c._id));
    const reasons = suspendedIds.length
      ? await AuditLog.find({ action: "course.suspended", resourceType: "course", resourceId: { $in: suspendedIds } })
          .sort({ createdAt: -1 }).select("resourceId details createdAt").lean()
      : [];
    const reasonFor = new Map();
    for (const r of reasons) if (!reasonFor.has(r.resourceId)) reasonFor.set(r.resourceId, r.details?.reason || "");

    res.status(200).json({
      success: true,
      counts: { instructorApplications: applications.length, suspendedCourses: suspended.length },
      instructorApplications: applications.map((i) => ({
        id: i._id,
        name: `${i.firstname} ${i.lastname}`.trim(),
        email: i.usermail,
        college: i.collegename || "",
        expertise: i.expertise || "",
        appliedAt: i.createdAt,
      })),
      suspendedCourses: suspended.map((c) => ({
        id: c._id,
        title: c.title,
        instructor: c.instructorId ? `${c.instructorId.firstname} ${c.instructorId.lastname}`.trim() : c.instructor,
        instructorEmail: c.instructorId?.usermail || null,
        suspendedAt: c.updatedAt,
        reason: reasonFor.get(String(c._id)) || "",
      })),
    });
  } catch (error) {
    next(error);
  }
};

// GET /admin/courses/:id/instructor — instructor record for the review panel
exports.courseInstructor = async (req, res, next) => {
  try {
    const course = await findCourse(req.params.id);
    const instructor = course.instructorId ? await Visiter.findById(course.instructorId).select("firstname lastname usermail status approvedAt expertise").lean() : null;
    res.status(200).json({ success: true, instructor });
  } catch (error) {
    next(error);
  }
};
