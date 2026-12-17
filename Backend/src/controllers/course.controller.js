const Course = require("../models/course.model");
const Lecture = require("../models/lecture.model");
const EnrolledUser = require("../models/enrolledUser.model");
const AppError = require("../utils/AppError");
const { logActivity } = require("../utils/activity");
const { studentCounts, lectureCounts } = require("../services/course.service");
const { assertId, isObjectId, escapeRegex, parsePagination, pageMeta } = require("../utils/helpers");
const Visiter = require("../models/Visiter.model");
const { lectureVideoUrl } = require("../utils/mediaToken");

// never send the stored video filename to clients; send the playable URL instead
const publicLecture = (l) => {
  const { videoFile, ...rest } = l;
  return { ...rest, videoUrl: lectureVideoUrl({ _id: l._id, videoFile, videoUrl: l.videoUrl }) };
};

// public instructor card for course detail pages (approved instructors only, no contact details)
const instructorCard = async (course) => {
  if (!course.instructorId) return null;
  const u = await Visiter.findOne({ _id: course.instructorId, role: "instructor", status: "active" })
    .select("firstname lastname avatar expertise bio socialLinks").lean();
  if (!u) return null;
  return {
    name: `${u.firstname || ""} ${u.lastname || ""}`.trim(),
    avatar: u.avatar || "",
    expertise: u.expertise || "",
    bio: u.bio || "",
    socialLinks: u.socialLinks || {},
  };
};

const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  title: { title: 1 },
};

const findPublicCourse = async (idOrSlug, user) => {
  const course = isObjectId(idOrSlug) ? await Course.findById(idOrSlug) : await Course.findOne({ slug: idOrSlug });
  if (!course) throw new AppError("Course not found", 404);
  if (!course.isPublished && user?.role !== "admin") throw new AppError("Course not found", 404);
  return course;
};

const hasAccess = async (user, courseId) => {
  if (!user) return false;
  if (user.role === "admin") return true;
  return !!(await EnrolledUser.exists({ userId: user._id, courseId, status: { $in: ["active", "completed"] } }));
};

// ================= PUBLIC: LIST =================
// GET /?search=&category=&level=&sort=newest|price_asc|price_desc|title&page=&limit=
exports.getCourses = async (req, res, next) => {
  try {
    const paging = parsePagination(req.query, 12, 50);
    const filter = { isPublished: true };
    if (req.query.category) filter.category = req.query.category;
    if (req.query.level) filter.level = req.query.level;
    if (req.query.search) {
      const rx = new RegExp(escapeRegex(req.query.search.trim()), "i");
      filter.$or = [{ title: rx }, { description: rx }, { instructor: rx }];
    }

    const [courses, total] = await Promise.all([
      Course.find(filter).sort(SORTS[req.query.sort] || SORTS.newest).skip(paging.skip).limit(paging.limit).lean(),
      Course.countDocuments(filter),
    ]);

    const ids = courses.map((c) => c._id);
    const [students, lessons] = await Promise.all([studentCounts(ids), lectureCounts(ids)]);

    res.status(200).json({
      success: true,
      ...pageMeta(total, paging),
      courses: courses.map((c) => ({
        ...c,
        students: students.get(String(c._id)) || 0,
        lessons: lessons.get(String(c._id)) || 0,
      })),
    });
  } catch (error) {
    next(error);
  }
};

exports.getCategories = async (req, res, next) => {
  try {
    const categories = await Course.distinct("category", { isPublished: true });
    res.status(200).json({ success: true, categories: categories.filter(Boolean).sort() });
  } catch (error) {
    next(error);
  }
};

// ================= PUBLIC: DETAIL (id or slug) =================
// lecture titles only, video links stay private until the student is enrolled
exports.getCourse = async (req, res, next) => {
  try {
    const course = await findPublicCourse(req.params.idOrSlug, req.user);
    const [students, lectures, enrolled, instructor] = await Promise.all([
      studentCounts([course._id]),
      Lecture.find({ courseId: course._id }).sort({ lectureOrder: 1, createdAt: 1 }).select("title lectureOrder section isFreePreview").lean(),
      hasAccess(req.user, course._id),
      instructorCard(course),
    ]);

    res.status(200).json({
      success: true,
      course: { ...course.toObject(), students: students.get(String(course._id)) || 0, lessons: lectures.length },
      outline: lectures.map((l) => ({
        id: l._id, title: l.title, order: l.lectureOrder, section: l.section || "General", isFreePreview: !!l.isFreePreview,
      })),
      instructor,
      enrolled,
    });
  } catch (error) {
    next(error);
  }
};

// ================= ENROLL (student) =================
// Free courses only. Paid courses are unlocked by the Razorpay flow: POST /payment/order -> POST /payment/verify.
exports.enroll = async (req, res, next) => {
  try {
    assertId(req.params.courseId, "course id");
    const course = await Course.findById(req.params.courseId);
    if (!course || !course.isPublished) throw new AppError("Course not found", 404);
    if (course.price > 0) throw new AppError("This course is paid. Complete the payment to enroll.", 402);

    const existing = await EnrolledUser.findOne({ userId: req.user._id, courseId: course._id });

    if (existing && ["active", "completed"].includes(existing.status)) {
      throw new AppError("You are already enrolled in this course", 409);
    }

    let enrollment;
    if (existing) {
      // previously cancelled / pending -> re-activate
      existing.status = "active";
      existing.amount = course.price;
      enrollment = await existing.save();
    } else {
      enrollment = await EnrolledUser.create({
        userId: req.user._id,
        courseId: course._id,
        amount: course.price,
        status: "active",
        lastAccessedAt: new Date(),
      });
    }

    logActivity("enrollment", `${req.user.name} enrolled in “${course.title}”`, "green", req.user._id);

    res.status(201).json({ success: true, message: "Enrolled successfully", enrollment });
  } catch (error) {
    next(error);
  }
};

// ================= ACCESS + LECTURES =================
exports.getCourseAccess = async (req, res, next) => {
  try {
    assertId(req.params.courseId, "course id");
    const access = await hasAccess(req.user, req.params.courseId);
    let status = null;
    if (req.user && req.user.role !== "admin") {
      const enr = await EnrolledUser.findOne({ userId: req.user._id, courseId: req.params.courseId }).select("status").lean();
      status = enr?.status || null;
    } else if (req.user?.role === "admin") {
      status = "active";
    }
    res.status(200).json({ success: true, hasAccess: access, status });
  } catch (error) {
    next(error);
  }
};

exports.getCourseLectures = async (req, res, next) => {
  try {
    assertId(req.params.courseId, "course id");
    if (!(await hasAccess(req.user, req.params.courseId))) {
      throw new AppError("You are not enrolled in this course", 403);
    }
    const lectures = await Lecture.find({ courseId: req.params.courseId }).sort({ lectureOrder: 1, createdAt: 1 }).lean();
    res.status(200).json({ success: true, count: lectures.length, lectures: lectures.map(publicLecture) });
  } catch (error) {
    next(error);
  }
};

// GET /course/:courseId/lectures/:lectureId/preview  (public)
// Only lectures marked as free previews, and only for published courses. Everything else needs enrollment.
exports.getFreePreview = async (req, res, next) => {
  try {
    assertId(req.params.courseId, "course id");
    assertId(req.params.lectureId, "lecture id");
    const course = await Course.exists({ _id: req.params.courseId, isPublished: true });
    if (!course) throw new AppError("Course not found", 404);
    const lecture = await Lecture.findOne({ _id: req.params.lectureId, courseId: req.params.courseId }).lean();
    if (!lecture) throw new AppError("Lecture not found", 404);
    if (!lecture.isFreePreview) throw new AppError("This lecture is not a free preview. Enroll to watch it.", 403);
    res.status(200).json({ success: true, lecture: { id: lecture._id, title: lecture.title }, videoUrl: lectureVideoUrl(lecture) });
  } catch (error) {
    next(error);
  }
};
