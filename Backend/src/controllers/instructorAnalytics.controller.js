const EnrolledUser = require("../models/enrolledUser.model");
const Course = require("../models/course.model");
const Lecture = require("../models/lecture.model");
const Assignment = require("../models/assignment.model");
const Submission = require("../models/submission.model");
const AppError = require("../utils/AppError");
const { lecturesByCourse, progressOf } = require("../services/course.service");
const { findOwnedCourse, ownedCourseIds } = require("../services/instructor.service");

const ACTIVE = ["active", "completed"];
const DAY = 24 * 60 * 60 * 1000;
const MAX_RANGE_DAYS = 732;
const dayKey = (d) => new Date(d).toISOString().slice(0, 10);
const startOfDay = (d) => new Date(`${dayKey(d)}T00:00:00.000Z`);
const studentName = (u) => (u ? `${u.firstname || ""} ${u.lastname || ""}`.trim() : "Student");

// date range in UTC, inclusive. Default: the last 30 days.
const parseRange = ({ from, to }) => {
  const end = to ? new Date(`${to}T23:59:59.999Z`) : new Date();
  const start = from ? new Date(`${from}T00:00:00.000Z`) : startOfDay(end.getTime() - 29 * DAY);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw new AppError("Invalid date range", 400);
  if (start > end) throw new AppError("'from' must be before 'to'", 400);
  if ((end - start) / DAY > MAX_RANGE_DAYS) throw new AppError("Date range can be at most two years", 400);
  return { start, end };
};

// every enrollment (not cancelled) of the instructor's courses, with the lecture lists needed for progress
const loadScope = async (userId, courseId) => {
  const ids = courseId ? [(await findOwnedCourse(userId, courseId))._id] : await ownedCourseIds(userId);
  const [enrollments, courses, lectureMap] = await Promise.all([
    EnrolledUser.find({ courseId: { $in: ids }, status: { $ne: "cancelled" } })
      .select("courseId userId status amount createdAt lastAccessedAt completedLectures")
      .lean(),
    Course.find({ _id: { $in: ids } }).select("title ratingsAverage ratingsCount isPublished").lean(),
    lecturesByCourse(ids),
  ]);
  return { ids, enrollments, courses, lectureMap };
};

// Revenue uses the same definition as Admin > Dashboard: EnrolledUser.amount on enrollments that are not cancelled.
const sumRevenue = (list) => list.reduce((sum, e) => sum + (e.amount || 0), 0);

// ================= DASHBOARD =================
// GET /instructor/dashboard
exports.getDashboard = async (req, res, next) => {
  try {
    const { enrollments, courses, lectureMap } = await loadScope(req.user._id);
    const active = enrollments.filter((e) => ACTIVE.includes(e.status));
    const courseTitle = new Map(courses.map((c) => [String(c._id), c.title]));

    // students per course
    const studentsPerCourse = courses.map((c) => ({
      id: c._id,
      title: c.title,
      isPublished: c.isPublished,
      students: active.filter((e) => String(e.courseId) === String(c._id)).length,
      revenue: sumRevenue(enrollments.filter((e) => String(e.courseId) === String(c._id))),
    })).sort((a, b) => b.students - a.students);

    // recent activity: enrollments, assignment submissions and lecture completions
    const [recentEnrollments, recentSubs, recentlyActive] = await Promise.all([
      EnrolledUser.find({ courseId: { $in: [...courseTitle.keys()] }, status: { $ne: "cancelled" } })
        .sort({ createdAt: -1 }).limit(10).populate("userId", "firstname lastname").lean(),
      Assignment.find({ courseId: { $in: [...courseTitle.keys()] } }).select("_id title courseId").lean()
        .then((as) => Submission.find({ assignmentId: { $in: as.map((a) => a._id) } })
          .sort({ submittedAt: -1 }).limit(10).populate("studentId", "firstname lastname").lean()
          .then((subs) => subs.map((s) => ({ s, a: as.find((x) => String(x._id) === String(s.assignmentId)) })))),
      EnrolledUser.find({ courseId: { $in: [...courseTitle.keys()] }, "completedLectures.0": { $exists: true } })
        .sort({ lastAccessedAt: -1 }).limit(15).populate("userId", "firstname lastname").lean(),
    ]);

    const lectureIds = recentlyActive.flatMap((e) => e.completedLectures.map((c) => c.lectureId));
    const lectureTitles = new Map((await Lecture.find({ _id: { $in: lectureIds } }).select("title").lean()).map((l) => [String(l._id), l.title]));

    const activity = [
      ...recentEnrollments.filter((e) => e.userId).map((e) => ({
        type: "enrollment",
        at: e.createdAt,
        student: studentName(e.userId),
        course: courseTitle.get(String(e.courseId)) || "Course",
        message: `${studentName(e.userId)} enrolled in ${courseTitle.get(String(e.courseId)) || "a course"}`,
      })),
      ...recentSubs.filter(({ s }) => s.studentId).map(({ s, a }) => ({
        type: "submission",
        at: s.submittedAt,
        student: studentName(s.studentId),
        course: courseTitle.get(String(a?.courseId)) || "Course",
        message: `${studentName(s.studentId)} submitted “${a?.title || "an assignment"}”`,
      })),
      ...recentlyActive.flatMap((e) => e.completedLectures.map((c) => ({
        type: "completion",
        at: c.completedAt,
        student: studentName(e.userId),
        course: courseTitle.get(String(e.courseId)) || "Course",
        message: `${studentName(e.userId)} completed “${lectureTitles.get(String(c.lectureId)) || "a lecture"}”`,
      }))),
    ].filter((a) => a.at).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 15);

    const revenue = sumRevenue(enrollments);
    res.status(200).json({
      success: true,
      totals: {
        courses: courses.length,
        published: courses.filter((c) => c.isPublished).length,
        drafts: courses.filter((c) => !c.isPublished).length,
        students: new Set(active.map((e) => String(e.userId))).size,
        enrollments: active.length,
        revenue,
        // the platform does not take a commission, so earnings equal revenue
        earnings: revenue,
        paidEnrollments: enrollments.filter((e) => (e.amount || 0) > 0).length,
      },
      studentsPerCourse,
      recentActivity: activity,
      lessonsPerCourse: courses.map((c) => ({ id: c._id, title: c.title, lessons: (lectureMap.get(String(c._id)) || []).length })),
    });
  } catch (error) {
    next(error);
  }
};

// ================= ANALYTICS =================
// GET /instructor/analytics?from=YYYY-MM-DD&to=YYYY-MM-DD&courseId=
exports.getAnalytics = async (req, res, next) => {
  try {
    const { from, to, courseId } = req.validatedQuery;
    const { start, end } = parseRange({ from, to });
    const { enrollments, courses, lectureMap } = await loadScope(req.user._id, courseId);
    const inRange = (d) => d && new Date(d) >= start && new Date(d) <= end;

    const active = enrollments.filter((e) => ACTIVE.includes(e.status));
    const activeInRange = active.filter((e) => inRange(e.createdAt));
    const revenueInRange = enrollments.filter((e) => inRange(e.createdAt));

    // per-enrollment progress (all time) to get completion and average progress
    const progressFor = (e) => progressOf(e, lectureMap.get(String(e.courseId)) || []);
    const activeProgress = active.map((e) => ({ e, p: progressFor(e) }));
    const completionRate = activeProgress.length
      ? Math.round((activeProgress.filter(({ p }) => p.progress === 100).length / activeProgress.length) * 100)
      : 0;
    const avgProgress = activeProgress.length
      ? Math.round(activeProgress.reduce((sum, { p }) => sum + p.progress, 0) / activeProgress.length)
      : 0;

    // day-by-day series (zero-filled) for the chart
    const series = new Map();
    for (let t = startOfDay(start).getTime(); t <= end.getTime(); t += DAY) {
      series.set(dayKey(t), { date: dayKey(t), enrollments: 0, revenue: 0 });
    }
    for (const e of revenueInRange) {
      const row = series.get(dayKey(e.createdAt));
      if (!row) continue;
      row.revenue += e.amount || 0;
      if (ACTIVE.includes(e.status)) row.enrollments += 1;
    }

    const perCourse = courses.map((c) => {
      const id = String(c._id);
      const mine = active.filter((e) => String(e.courseId) === id);
      const minePaid = enrollments.filter((e) => String(e.courseId) === id);
      const progs = mine.map((e) => progressFor(e));
      return {
        id: c._id,
        title: c.title,
        isPublished: c.isPublished,
        students: mine.length,
        enrollmentsInRange: mine.filter((e) => inRange(e.createdAt)).length,
        revenue: sumRevenue(minePaid),
        revenueInRange: sumRevenue(minePaid.filter((e) => inRange(e.createdAt))),
        completionRate: mine.length ? Math.round((progs.filter((p) => p.progress === 100).length / mine.length) * 100) : 0,
        avgProgress: progs.length ? Math.round(progs.reduce((s, p) => s + p.progress, 0) / progs.length) : 0,
        activeInRange: mine.filter((e) => inRange(e.lastAccessedAt)).length,
        rating: c.ratingsAverage || 0,
        ratingsCount: c.ratingsCount || 0,
      };
    }).sort((a, b) => b.students - a.students);

    res.status(200).json({
      success: true,
      range: { from: dayKey(start), to: dayKey(end) },
      summary: {
        enrollmentsInRange: activeInRange.length,
        revenueInRange: sumRevenue(revenueInRange),
        revenueTotal: sumRevenue(enrollments),
        totalStudents: new Set(active.map((e) => String(e.userId))).size,
        activeLearnersInRange: active.filter((e) => inRange(e.lastAccessedAt)).length,
        completionRate,
        avgProgress,
      },
      series: [...series.values()],
      perCourse,
    });
  } catch (error) {
    next(error);
  }
};
