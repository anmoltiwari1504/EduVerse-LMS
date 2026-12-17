const Course = require("../models/course.model");
const Lecture = require("../models/lecture.model");
const Assignment = require("../models/assignment.model");
const Submission = require("../models/submission.model");
const CourseResource = require("../models/courseResource.model");
const CourseReview = require("../models/courseReview.model");
const LectureProgress = require("../models/lectureProgress.model");
const LectureNote = require("../models/lectureNote.model");
const Bookmark = require("../models/bookmark.model");
const EnrolledUser = require("../models/enrolledUser.model");
const Visiter = require("../models/Visiter.model");
const AppError = require("../utils/AppError");
const { logActivity } = require("../utils/activity");
const { notifyUser } = require("../services/notification.service");
const { recordAudit } = require("../utils/audit");
const { studentCounts, lectureCounts, uniqueSlug } = require("../services/course.service");
const { deleteCourseFiles } = require("../services/instructor.service");
const { removeThumbnailFile } = require("../utils/thumbnailUpload");
const { assertId, escapeRegex, pick, parsePagination, pageMeta } = require("../utils/helpers");

const LEVELS = ["Beginner", "Intermediate", "Advanced"];
const COURSE_FIELDS = ["title", "description", "thumbnail", "instructor", "instructorId", "category", "level", "price", "duration", "isPublished"];

const findCourse = async (id) => {
  assertId(id, "course id");
  const course = await Course.findById(id);
  if (!course) throw new AppError("Course not found", 404);
  return course;
};

// if an instructor account is chosen, keep the display name in sync with it
const applyInstructor = async (data) => {
  if (data.instructorId === "" || data.instructorId === null) {
    data.instructorId = undefined;
  } else if (data.instructorId) {
    assertId(data.instructorId, "instructor id");
    const inst = await Visiter.findOne({ _id: data.instructorId, role: "instructor" });
    if (!inst) throw new AppError("Instructor not found", 404);
    data.instructor = data.instructor || inst.name;
  }
};

const cleanCourseData = (body) => {
  const data = pick(body, COURSE_FIELDS);
  if (data.price !== undefined) {
    data.price = Number(data.price);
    if (!Number.isFinite(data.price) || data.price < 0) throw new AppError("Price must be a positive number", 400);
  }
  if (data.level !== undefined && !LEVELS.includes(data.level)) throw new AppError("Invalid level", 400);
  if (data.isPublished !== undefined) data.isPublished = data.isPublished === true || data.isPublished === "true";
  return data;
};

// ================= COURSES =================
// GET /courses?search=&category=&status=published|draft&page=&limit=
exports.getCourses = async (req, res, next) => {
  try {
    const paging = parsePagination(req.query, 12);
    const filter = {};
    if (req.query.category) filter.category = req.query.category;
    if (req.query.status === "published") filter.isPublished = true;
    if (req.query.status === "draft") filter.isPublished = false;
    if (req.query.search) {
      const rx = new RegExp(escapeRegex(req.query.search.trim()), "i");
      filter.$or = [{ title: rx }, { instructor: rx }];
    }

    const [courses, total, categories] = await Promise.all([
      Course.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit).lean(),
      Course.countDocuments(filter),
      Course.distinct("category"),
    ]);

    const ids = courses.map((c) => c._id);
    const [students, lessons] = await Promise.all([studentCounts(ids), lectureCounts(ids)]);

    res.status(200).json({
      success: true,
      ...pageMeta(total, paging),
      categories: categories.filter(Boolean).sort(),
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

exports.getCourse = async (req, res, next) => {
  try {
    const course = await findCourse(req.params.id);
    const [students, lessons] = await Promise.all([
      studentCounts([course._id]), lectureCounts([course._id]),
    ]);
    res.status(200).json({
      success: true,
      course: { ...course.toObject(), students: students.get(String(course._id)) || 0, lessons: lessons.get(String(course._id)) || 0 },
    });
  } catch (error) {
    next(error);
  }
};

exports.createCourse = async (req, res, next) => {
  try {
    const data = cleanCourseData(req.body);
    if (!data.title || !data.description) throw new AppError("title and description are required", 400);
    await applyInstructor(data);
    if (!data.instructor) throw new AppError("instructor is required", 400);

    data.slug = await uniqueSlug(data.title);
    const course = await Course.create(data);

    logActivity("course_created", `New course “${course.title}” was added`, "indigo", req.user._id);

    res.status(201).json({ success: true, message: "Course created", course });
  } catch (error) {
    next(error);
  }
};

exports.updateCourse = async (req, res, next) => {
  try {
    const course = await findCourse(req.params.id);
    const data = cleanCourseData(req.body);
    await applyInstructor(data);

    // a suspended course cannot be published again until it is restored
    if (data.isPublished === true && course.moderationStatus === "suspended") {
      throw new AppError("This course is suspended. Restore it before publishing.", 409);
    }
    // slug stays the same on edit so existing /course/:slug links keep working
    course.set(data);
    await course.save();

    res.status(200).json({ success: true, message: "Course updated", course });
  } catch (error) {
    next(error);
  }
};

const setPublished = (value) => async (req, res, next) => {
  try {
    const course = await findCourse(req.params.id);
    if (value && course.moderationStatus === "suspended") {
      throw new AppError("This course is suspended. Restore it before publishing.", 409);
    }
    course.isPublished = value;
    await course.save();

    await recordAudit(req, {
      action: value ? "course.published" : "course.unpublished", resourceType: "course", resourceId: course._id,
      summary: `${value ? "Published" : "Unpublished"} “${course.title}”`,
    });

    logActivity(
      value ? "course_published" : "course_unpublished",
      `“${course.title}” was ${value ? "published" : "unpublished"}`,
      value ? "green" : "amber",
      req.user._id
    );

    res.status(200).json({ success: true, message: value ? "Course published" : "Course unpublished", course });
  } catch (error) {
    next(error);
  }
};

exports.publishCourse = setPublished(true);
exports.unpublishCourse = setPublished(false);

// POST /anmol/courses/:id/thumbnail
exports.uploadThumbnail = async (req, res, next) => {
  try {
    if (!req.file) throw new AppError("Choose an image to upload", 400);
    const course = await findCourse(req.params.id);
    const old = course.thumbnail;
    course.thumbnail = `/uploads/thumbnails/${req.file.filename}`;
    await course.save();
    if (old && old !== course.thumbnail) removeThumbnailFile(old);
    res.status(200).json({ success: true, message: "Thumbnail updated", course });
  } catch (error) {
    if (req.file) removeThumbnailFile(`/uploads/thumbnails/${req.file.filename}`);
    next(error);
  }
};

exports.deleteCourse = async (req, res, next) => {
  try {
    const course = await findCourse(req.params.id);

    const enrolled = await EnrolledUser.countDocuments({ courseId: course._id });
    if (enrolled > 0) {
      throw new AppError(`This course has ${enrolled} enrollment(s). Unpublish it instead of deleting.`, 409);
    }

    await deleteCourseFiles(course);
    const assignments = await Assignment.find({ courseId: course._id }).select("_id").lean();
    await Submission.deleteMany({ assignmentId: { $in: assignments.map((a) => a._id) } });
    await Assignment.deleteMany({ courseId: course._id });
    await CourseResource.deleteMany({ courseId: course._id });
    await CourseReview.deleteMany({ courseId: course._id });
    await LectureProgress.deleteMany({ courseId: course._id });
    await LectureNote.deleteMany({ courseId: course._id });
    await Bookmark.deleteMany({ courseId: course._id });
    await Lecture.deleteMany({ courseId: course._id });
    await course.deleteOne();

    res.status(200).json({ success: true, message: "Course deleted" });
  } catch (error) {
    next(error);
  }
};

// ================= LECTURES =================
exports.getLectures = async (req, res, next) => {
  try {
    const course = await findCourse(req.params.id);
    const lectures = await Lecture.find({ courseId: course._id }).sort({ lectureOrder: 1, createdAt: 1 });
    res.status(200).json({ success: true, count: lectures.length, lectures });
  } catch (error) {
    next(error);
  }
};

exports.createLecture = async (req, res, next) => {
  try {
    const course = await findCourse(req.params.id);
    const data = pick(req.body, ["title", "videoUrl", "notes", "lectureOrder"]);
    if (!data.title) throw new AppError("title is required", 400);

    if (data.lectureOrder === undefined) {
      const last = await Lecture.findOne({ courseId: course._id }).sort({ lectureOrder: -1 }).select("lectureOrder").lean();
      data.lectureOrder = (last?.lectureOrder || 0) + 1;
    }

    const lecture = await Lecture.create({ ...data, courseId: course._id });
    res.status(201).json({ success: true, message: "Lecture added", lecture });
  } catch (error) {
    next(error);
  }
};

exports.updateLecture = async (req, res, next) => {
  try {
    assertId(req.params.lectureId, "lecture id");
    const lecture = await Lecture.findById(req.params.lectureId);
    if (!lecture) throw new AppError("Lecture not found", 404);

    lecture.set(pick(req.body, ["title", "videoUrl", "notes", "lectureOrder"]));
    await lecture.save();
    res.status(200).json({ success: true, message: "Lecture updated", lecture });
  } catch (error) {
    next(error);
  }
};

exports.deleteLecture = async (req, res, next) => {
  try {
    assertId(req.params.lectureId, "lecture id");
    const lecture = await Lecture.findById(req.params.lectureId);
    if (!lecture) throw new AppError("Lecture not found", 404);

    await EnrolledUser.updateMany(
      { courseId: lecture.courseId },
      { $pull: { completedLectures: { lectureId: lecture._id } } }
    );
    await lecture.deleteOne();
    res.status(200).json({ success: true, message: "Lecture deleted" });
  } catch (error) {
    next(error);
  }
};

// ================= ASSIGNMENTS =================
const parseDue = (v) => {
  const d = new Date(v);
  if (!v || Number.isNaN(d.getTime())) throw new AppError("A valid dueDate is required", 400);
  return d;
};

// GET /assignments?courseId=
exports.getAssignments = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.courseId) filter.courseId = assertId(req.query.courseId, "course id");

    const assignments = await Assignment.find(filter).sort({ dueDate: -1 }).populate("courseId", "title").lean();
    const ids = assignments.map((a) => a._id);
    const subs = ids.length ? await Submission.find({ assignmentId: { $in: ids } }).select("assignmentId").lean() : [];
    const count = new Map();
    for (const s of subs) count.set(String(s.assignmentId), (count.get(String(s.assignmentId)) || 0) + 1);

    res.status(200).json({
      success: true,
      count: assignments.length,
      assignments: assignments.map((a) => ({
        ...a,
        course: a.courseId ? { id: a.courseId._id, title: a.courseId.title } : null,
        courseId: a.courseId?._id,
        submissions: count.get(String(a._id)) || 0,
      })),
    });
  } catch (error) {
    next(error);
  }
};

exports.createAssignment = async (req, res, next) => {
  try {
    const course = await findCourse(req.params.id);
    const data = pick(req.body, ["title", "description", "maxScore"]);
    if (!data.title) throw new AppError("title is required", 400);

    const assignment = await Assignment.create({
      ...data, courseId: course._id, dueDate: parseDue(req.body.dueDate), createdBy: req.user._id,
    });
    res.status(201).json({ success: true, message: "Assignment created", assignment });
  } catch (error) {
    next(error);
  }
};

exports.updateAssignment = async (req, res, next) => {
  try {
    assertId(req.params.assignmentId, "assignment id");
    const a = await Assignment.findById(req.params.assignmentId);
    if (!a) throw new AppError("Assignment not found", 404);

    const body = req.body || {};
    a.set(pick(body, ["title", "description", "maxScore"]));
    if (body.dueDate !== undefined) a.dueDate = parseDue(body.dueDate);
    await a.save();
    res.status(200).json({ success: true, message: "Assignment updated", assignment: a });
  } catch (error) {
    next(error);
  }
};

exports.deleteAssignment = async (req, res, next) => {
  try {
    assertId(req.params.assignmentId, "assignment id");
    const a = await Assignment.findById(req.params.assignmentId);
    if (!a) throw new AppError("Assignment not found", 404);

    await Submission.deleteMany({ assignmentId: a._id });
    await a.deleteOne();
    res.status(200).json({ success: true, message: "Assignment deleted" });
  } catch (error) {
    next(error);
  }
};

exports.getSubmissions = async (req, res, next) => {
  try {
    assertId(req.params.assignmentId, "assignment id");
    const subs = await Submission.find({ assignmentId: req.params.assignmentId })
      .sort({ submittedAt: -1 })
      .populate("studentId", "firstname lastname usermail");
    res.status(200).json({
      success: true,
      count: subs.length,
      submissions: subs.map((s) => ({
        ...s.toObject(),
        student: s.studentId ? { id: s.studentId._id, name: `${s.studentId.firstname} ${s.studentId.lastname}`, email: s.studentId.usermail } : null,
        studentId: s.studentId?._id,
      })),
    });
  } catch (error) {
    next(error);
  }
};

exports.gradeSubmission = async (req, res, next) => {
  try {
    assertId(req.params.submissionId, "submission id");
    const sub = await Submission.findById(req.params.submissionId);
    if (!sub) throw new AppError("Submission not found", 404);

    const body = req.body || {};
    const grade = Number(body.grade);
    if (!Number.isFinite(grade) || grade < 0) throw new AppError("grade must be a non-negative number", 400);

    const assignment = await Assignment.findById(sub.assignmentId).select("maxScore").lean();
    if (assignment && grade > assignment.maxScore) throw new AppError(`grade cannot exceed ${assignment.maxScore}`, 400);

    sub.grade = grade;
    sub.feedback = body.feedback;
    sub.status = "graded";
    await sub.save();
    notifyUser(sub.studentId, {
      type: "assignment_graded",
      title: "Your assignment was graded",
      message: `You scored ${grade}${assignment ? ` out of ${assignment.maxScore}` : ""}.`,
      link: "/student/assignments",
    });
    res.status(200).json({ success: true, message: "Submission graded", submission: sub });
  } catch (error) {
    next(error);
  }
};
