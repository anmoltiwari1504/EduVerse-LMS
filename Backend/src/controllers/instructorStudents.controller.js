const EnrolledUser = require("../models/enrolledUser.model");
const Visiter = require("../models/Visiter.model");
const Lecture = require("../models/lecture.model");
const LectureProgress = require("../models/lectureProgress.model");
const Assignment = require("../models/assignment.model");
const Submission = require("../models/submission.model");
const AppError = require("../utils/AppError");
const { assertId, escapeRegex, parsePagination, pageMeta } = require("../utils/helpers");
const { lecturesByCourse, progressOf } = require("../services/course.service");
const { findOwnedCourse, ownedCourseIds } = require("../services/instructor.service");

const ACTIVE = ["active", "completed"];
const studentName = (u) => (u ? `${u.firstname || ""} ${u.lastname || ""}`.trim() : "Student");

// GET /instructor/students?courseId=&search=&status=all|active|completed&page=&limit=
exports.listStudents = async (req, res, next) => {
  try {
    const { courseId, search, status = "all" } = req.validatedQuery;
    const { page, limit, skip } = parsePagination(req.validatedQuery, 20, 100);

    const courseIds = courseId ? [(await findOwnedCourse(req.user._id, courseId))._id] : await ownedCourseIds(req.user._id);
    const filter = { courseId: { $in: courseIds } };
    filter.status = status === "all" ? { $in: ACTIVE } : status;

    if (search && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), "i");
      const matches = await Visiter.find({ $or: [{ firstname: rx }, { lastname: rx }, { usermail: rx }] }).select("_id").lean();
      filter.userId = { $in: matches.map((m) => m._id) };
    }

    const [rows, total] = await Promise.all([
      EnrolledUser.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("userId", "firstname lastname usermail avatar")
        .populate("courseId", "title")
        .lean(),
      EnrolledUser.countDocuments(filter),
    ]);

    const lectureMap = await lecturesByCourse([...new Set(rows.map((r) => String(r.courseId?._id || r.courseId)))]);
    const students = rows.filter((r) => r.userId && r.courseId).map((r) => {
      const lectures = lectureMap.get(String(r.courseId._id)) || [];
      const p = progressOf(r, lectures);
      return {
        enrollmentId: r._id,
        student: { id: r.userId._id, name: studentName(r.userId), email: r.userId.usermail, avatar: r.userId.avatar || "" },
        course: { id: r.courseId._id, title: r.courseId.title },
        status: r.status,
        amount: r.amount || 0,
        enrolledAt: r.createdAt,
        lastAccessedAt: r.lastAccessedAt || null,
        completedLessons: p.completedLessons,
        totalLessons: p.totalLessons,
        progress: p.progress,
      };
    });

    res.status(200).json({ success: true, ...pageMeta(total, { page, limit }), students });
  } catch (error) {
    next(error);
  }
};

// GET /instructor/students/:userId
// One student's progress across the instructor's own courses: lecture completion, saved positions and submissions.
exports.getStudent = async (req, res, next) => {
  try {
    assertId(req.params.userId, "student id");
    const courseIds = await ownedCourseIds(req.user._id);

    const enrollments = await EnrolledUser.find({ userId: req.params.userId, courseId: { $in: courseIds }, status: { $ne: "cancelled" } })
      .populate("courseId", "title")
      .lean();
    if (!enrollments.length) throw new AppError("Student not found in your courses", 404);

    const student = await Visiter.findById(req.params.userId).select("firstname lastname usermail avatar city userphone").lean();
    const ids = enrollments.map((e) => e.courseId._id);
    const lectureMap = await lecturesByCourse(ids);

    const positions = await LectureProgress.find({ userId: req.params.userId, courseId: { $in: ids } }).select("lectureId position duration lastWatchedAt").lean();
    const positionByLecture = new Map(positions.map((p) => [String(p.lectureId), p]));

    const assignments = await Assignment.find({ courseId: { $in: ids } }).select("title courseId maxScore dueDate").lean();
    const subs = await Submission.find({ studentId: req.params.userId, assignmentId: { $in: assignments.map((a) => a._id) } }).lean();
    const subByAssignment = new Map(subs.map((s) => [String(s.assignmentId), s]));

    const courses = enrollments.map((e) => {
      const lectures = lectureMap.get(String(e.courseId._id)) || [];
      const p = progressOf(e, lectures);
      const doneAt = new Map(e.completedLectures.map((c) => [String(c.lectureId), c.completedAt]));
      return {
        enrollmentId: e._id,
        course: { id: e.courseId._id, title: e.courseId.title },
        status: e.status,
        enrolledAt: e.createdAt,
        lastAccessedAt: e.lastAccessedAt || null,
        completedLessons: p.completedLessons,
        totalLessons: p.totalLessons,
        progress: p.progress,
        lectures: lectures.map((l) => ({
          id: l._id,
          title: l.title,
          section: l.section || "General",
          completed: p.doneIds.has(String(l._id)),
          completedAt: p.doneIds.has(String(l._id)) ? doneAt.get(String(l._id)) : null,
          position: positionByLecture.get(String(l._id))?.position || 0,
          lastWatchedAt: positionByLecture.get(String(l._id))?.lastWatchedAt || null,
        })),
      };
    });

    const submissions = subs.map((s) => {
      const a = assignments.find((x) => String(x._id) === String(s.assignmentId));
      return {
        id: s._id,
        assignment: { id: a?._id, title: a?.title || "Assignment", maxScore: a?.maxScore || 100, dueDate: a?.dueDate },
        status: s.status,
        grade: s.grade ?? null,
        feedback: s.feedback || "",
        submittedAt: s.submittedAt,
      };
    });

    res.status(200).json({
      success: true,
      student: { id: student?._id || req.params.userId, name: studentName(student), email: student?.usermail, avatar: student?.avatar || "", city: student?.city || "", phone: student?.userphone || "" },
      courses,
      submissions,
    });
  } catch (error) {
    next(error);
  }
};
