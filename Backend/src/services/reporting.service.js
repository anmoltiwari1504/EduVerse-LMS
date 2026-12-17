const EnrolledUser = require("../models/enrolledUser.model");
const Course = require("../models/course.model");
const Visiter = require("../models/Visiter.model");
const Lecture = require("../models/lecture.model");
const Coupon = require("../models/coupon.model");
const RefundRequest = require("../models/refundRequest.model");
const Exam = require("../models/exam.model");
const ExamAttempt = require("../models/examAttempt.model");
const Assignment = require("../models/assignment.model");
const Submission = require("../models/submission.model");
const StudyLog = require("../models/studyLog.model");
const AppError = require("../utils/AppError");

const DAY = 86400000;
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const dayKey = (d) => new Date(d).toISOString().slice(0, 10);
const monthKey = (d) => new Date(d).toISOString().slice(0, 7);
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

// Parses ?from=&to= (dates or ISO times). A plain date for "to" includes that whole day.
const parseRange = (query = {}, { defaultDays = 30, maxDays = 366 } = {}) => {
  const to = query.to ? new Date(query.to) : new Date();
  const from = query.from ? new Date(query.from) : new Date(to.getTime() - defaultDays * DAY);
  if (Number.isNaN(to.getTime()) || Number.isNaN(from.getTime())) throw new AppError("Invalid date range", 400);
  if (query.to && DATE_ONLY.test(query.to)) to.setTime(to.getTime() + DAY - 1);
  if (from > to) throw new AppError("'from' must be before 'to'", 400);
  if ((to - from) / DAY > maxDays) throw new AppError(`Date range cannot exceed ${maxDays} days`, 400);
  return { from, to };
};

const sumOf = (rows, pick = (r) => r.amount) => round2(rows.reduce((s, r) => s + (Number(pick(r)) || 0), 0));

// ================= REVENUE =================
// Gross revenue uses the same definition as the admin dashboard: enrolments not cancelled, by amount paid.
const revenueReport = async ({ from, to, granularity = "day", courseId, instructorId }) => {
  let courseIds = null;
  if (instructorId) {
    courseIds = (await Course.find({ instructorId }).select("_id").lean()).map((c) => String(c._id));
  }
  if (courseId) {
    courseIds = courseIds ? courseIds.filter((id) => id === String(courseId)) : [String(courseId)];
  }
  const scope = courseIds ? { courseId: { $in: courseIds } } : {};

  const [enrolls, refunds, coupons] = await Promise.all([
    EnrolledUser.find({ ...scope, createdAt: { $gte: from, $lte: to }, status: { $ne: "cancelled" } })
      .select("courseId amount createdAt razorpayPaymentId").lean(),
    RefundRequest.find({ ...scope, createdAt: { $gte: from, $lte: to } })
      .select("courseId amount status settlement createdAt").lean(),
    Coupon.find({}).select("code usageCount usageLimit isActive expiresAt").lean(),
  ]);

  const courseKeys = [...new Set([...enrolls, ...refunds].map((x) => String(x.courseId)))];
  const courses = courseKeys.length ? await Course.find({ _id: { $in: courseKeys } }).select("title instructor instructorId").lean() : [];
  const instructorKeys = [...new Set(courses.filter((c) => c.instructorId).map((c) => String(c.instructorId)))];
  const instructors = instructorKeys.length ? await Visiter.find({ _id: { $in: instructorKeys } }).select("firstname lastname").lean() : [];
  const cMap = new Map(courses.map((c) => [String(c._id), c]));
  const iMap = new Map(instructors.map((i) => [String(i._id), `${i.firstname || ""} ${i.lastname || ""}`.trim()]));
  const instructorOf = (c) => (c?.instructorId ? iMap.get(String(c.instructorId)) || c.instructor : c?.instructor) || "Unknown";

  const approved = refunds.filter((r) => r.status === "approved");
  const requested = refunds.filter((r) => r.status === "requested");
  const rejected = refunds.filter((r) => r.status === "rejected");
  const recorded = approved.filter((r) => r.settlement?.status === "recorded");
  const gross = sumOf(enrolls);
  const paidOrders = enrolls.filter((e) => (Number(e.amount) || 0) > 0).length;
  const onlinePayments = enrolls.filter((e) => e.razorpayPaymentId).length;

  // time series, one bucket per day or month in the range (UTC)
  const keyOf = granularity === "month" ? monthKey : dayKey;
  const keys = [];
  if (granularity === "month") {
    let d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), 1));
    while (d <= to) { keys.push(monthKey(d)); d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)); }
  } else {
    let d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
    while (d <= to) { keys.push(dayKey(d)); d = new Date(d.getTime() + DAY); }
  }
  const series = new Map(keys.map((k) => [k, { period: k, revenue: 0, sales: 0, refundsApproved: 0 }]));
  for (const e of enrolls) {
    const b = series.get(keyOf(e.createdAt));
    if (b) { b.revenue += Number(e.amount) || 0; if ((Number(e.amount) || 0) > 0) b.sales += 1; }
  }
  for (const r of approved) {
    const b = series.get(keyOf(r.createdAt));
    if (b) b.refundsApproved += Number(r.amount) || 0;
  }

  // per course and per instructor
  const byCourse = new Map();
  const touchCourse = (id) => {
    if (!byCourse.has(id)) {
      const c = cMap.get(id);
      byCourse.set(id, { courseId: id, title: c?.title || "Deleted course", instructor: instructorOf(c), sales: 0, revenue: 0, refundsApproved: 0 });
    }
    return byCourse.get(id);
  };
  for (const e of enrolls) {
    const row = touchCourse(String(e.courseId));
    row.revenue += Number(e.amount) || 0;
    if ((Number(e.amount) || 0) > 0) row.sales += 1;
  }
  for (const r of approved) touchCourse(String(r.courseId)).refundsApproved += Number(r.amount) || 0;
  const courseWise = [...byCourse.values()].map((r) => ({ ...r, revenue: round2(r.revenue), refundsApproved: round2(r.refundsApproved) }))
    .sort((a, b) => b.revenue - a.revenue);

  const byInstructor = new Map();
  for (const row of courseWise) {
    const key = row.instructor;
    const agg = byInstructor.get(key) || { instructor: key, courses: 0, sales: 0, grossRevenue: 0 };
    agg.courses += 1; agg.sales += row.sales; agg.grossRevenue += row.revenue;
    byInstructor.set(key, agg);
  }
  const instructorEarnings = [...byInstructor.values()]
    .map((r) => ({ ...r, grossRevenue: round2(r.grossRevenue) })).sort((a, b) => b.grossRevenue - a.grossRevenue);

  return {
    range: { from, to, granularity },
    summary: {
      grossRevenue: gross,
      paidEnrolments: paidOrders,
      onlinePayments,
      averageOrderValue: paidOrders ? round2(gross / paidOrders) : 0,
      refunds: {
        requested: { count: requested.length, amount: sumOf(requested) },
        approved: { count: approved.length, amount: sumOf(approved) },
        rejected: { count: rejected.length },
        settlementRecorded: { count: recorded.length, amount: sumOf(recorded) },
      },
      netRevenueAfterApprovedRefunds: round2(gross - sumOf(approved)),
      commission: { available: false, reason: "No platform commission rate is configured, so earnings are shown as gross" },
      failedPayments: { available: false, reason: "Failed payment attempts are not recorded by the system yet" },
    },
    series: [...series.values()].map((s) => ({ ...s, revenue: round2(s.revenue), refundsApproved: round2(s.refundsApproved) })),
    courseWise,
    instructorEarnings,
    coupons: {
      redemptionTracking: false,
      note: "Coupons are not applied at checkout yet, so usage counts stay at zero until checkout redemption is approved",
      items: coupons.map((c) => ({ code: c.code, usageCount: c.usageCount || 0, usageLimit: c.usageLimit ?? null, isActive: c.isActive, expiresAt: c.expiresAt || null }))
        .sort((a, b) => b.usageCount - a.usageCount).slice(0, 20),
    },
  };
};

// CSV-ready tables from the revenue report
const revenueTable = (report, type) => {
  if (type === "courses") {
    return {
      columns: [{ key: "title", label: "Course" }, { key: "instructor", label: "Instructor" }, { key: "sales", label: "Paid sales" }, { key: "revenue", label: "Gross revenue" }, { key: "refundsApproved", label: "Approved refunds (record)" }],
      rows: report.courseWise,
    };
  }
  if (type === "instructors") {
    return {
      columns: [{ key: "instructor", label: "Instructor" }, { key: "courses", label: "Courses" }, { key: "sales", label: "Paid sales" }, { key: "grossRevenue", label: "Gross revenue" }],
      rows: report.instructorEarnings,
    };
  }
  return {
    columns: [{ key: "period", label: "Period" }, { key: "sales", label: "Paid sales" }, { key: "revenue", label: "Gross revenue" }, { key: "refundsApproved", label: "Approved refunds (record)" }],
    rows: report.series,
  };
};

// ================= PLATFORM REPORTS =================
const ROLES = ["student", "instructor", "admin"];
const STATUSES = ["active", "pending", "blocked", "rejected"];

const reportOverview = async ({ from, to }) => {
  const count = (filter) => Visiter.countDocuments(filter);
  const [students, instApproved, instPending, instRejected, instBlocked, published, drafts, suspended, enrolls] = await Promise.all([
    count({ role: "student" }),
    count({ role: "instructor", status: "active" }),
    count({ role: "instructor", status: "pending" }),
    count({ role: "instructor", status: "rejected" }),
    count({ role: "instructor", status: "blocked" }),
    Course.countDocuments({ isPublished: true }),
    Course.countDocuments({ isPublished: false, moderationStatus: "active" }),
    Course.countDocuments({ moderationStatus: "suspended" }),
    EnrolledUser.find({ createdAt: { $gte: from, $lte: to } }).select("status amount").lean(),
  ]);
  const byStatus = (s) => enrolls.filter((e) => e.status === s).length;
  const rows = [
    { metric: "Students", value: students },
    { metric: "Instructors approved", value: instApproved },
    { metric: "Instructors pending approval", value: instPending },
    { metric: "Instructors rejected", value: instRejected },
    { metric: "Instructors blocked", value: instBlocked },
    { metric: "Courses published", value: published },
    { metric: "Courses in draft", value: drafts },
    { metric: "Courses suspended", value: suspended },
    { metric: "Enrolments in period", value: enrolls.length },
    { metric: "Enrolments active", value: byStatus("active") },
    { metric: "Enrolments completed", value: byStatus("completed") },
    { metric: "Enrolments pending payment", value: byStatus("pending") },
    { metric: "Enrolments cancelled", value: byStatus("cancelled") },
    { metric: "Gross revenue in period", value: sumOf(enrolls.filter((e) => e.status !== "cancelled")) },
  ];
  return { summary: {}, columns: [{ key: "metric", label: "Metric" }, { key: "value", label: "Value" }], rows };
};

const reportUsers = async ({ from, to }) => {
  const rows = [];
  for (const role of ROLES) {
    for (const status of STATUSES) {
      const [total, joined] = await Promise.all([
        Visiter.countDocuments({ role, status }),
        Visiter.countDocuments({ role, status, createdAt: { $gte: from, $lte: to } }),
      ]);
      if (total || joined) rows.push({ role, status, total, joinedInPeriod: joined });
    }
  }
  return { summary: {}, columns: [{ key: "role", label: "Role" }, { key: "status", label: "Status" }, { key: "total", label: "Total" }, { key: "joinedInPeriod", label: "Joined in period" }], rows };
};

const reportCourses = async ({ from, to }) => {
  const [courses, enrolls, lectures] = await Promise.all([
    Course.find({}).select("title instructor instructorId isPublished moderationStatus ratingsAverage ratingsCount category createdAt").populate("instructorId", "firstname lastname").lean(),
    EnrolledUser.find({ createdAt: { $gte: from, $lte: to } }).select("courseId status completedLectures").lean(),
    Lecture.find({}).select("courseId").lean(),
  ]);
  const lessons = new Map();
  for (const l of lectures) lessons.set(String(l.courseId), (lessons.get(String(l.courseId)) || 0) + 1);
  const byCourse = new Map();
  for (const e of enrolls) {
    const k = String(e.courseId);
    const agg = byCourse.get(k) || { students: 0, progress: 0, completed: 0 };
    agg.students += 1;
    if (e.status === "completed") agg.completed += 1;
    const total = lessons.get(k) || 0;
    agg.progress += total ? Math.min(1, (e.completedLectures || []).length / total) : 0;
    byCourse.set(k, agg);
  }
  const rows = courses.map((c) => {
    const k = String(c._id);
    const agg = byCourse.get(k) || { students: 0, progress: 0, completed: 0 };
    const inst = c.instructorId ? `${c.instructorId.firstname} ${c.instructorId.lastname}` : c.instructor;
    return {
      title: c.title,
      instructor: inst,
      status: c.moderationStatus === "suspended" ? "suspended" : c.isPublished ? "published" : "draft",
      lessons: lessons.get(k) || 0,
      students: agg.students,
      completed: agg.completed,
      avgProgressPercent: agg.students ? Math.round((agg.progress / agg.students) * 100) : 0,
      rating: c.ratingsCount ? round2(c.ratingsAverage) : null,
      ratingsCount: c.ratingsCount || 0,
    };
  }).sort((a, b) => b.students - a.students);
  return {
    summary: { note: "Enrolment figures count enrolments created in the period; progress is measured across those enrolments." },
    columns: [
      { key: "title", label: "Course" }, { key: "instructor", label: "Instructor" }, { key: "status", label: "Status" },
      { key: "lessons", label: "Lessons" }, { key: "students", label: "Students" }, { key: "completed", label: "Completed" },
      { key: "avgProgressPercent", label: "Avg progress %" }, { key: "rating", label: "Rating" }, { key: "ratingsCount", label: "Reviews" },
    ],
    rows,
  };
};

const reportEnrollments = async ({ from, to }) => {
  const enrolls = await EnrolledUser.find({ createdAt: { $gte: from, $lte: to } }).select("status amount createdAt").lean();
  const months = new Map();
  for (const e of enrolls) {
    const k = monthKey(e.createdAt);
    const m = months.get(k) || { month: k, total: 0, active: 0, completed: 0, pending: 0, cancelled: 0, revenue: 0 };
    m.total += 1; m[e.status] = (m[e.status] || 0) + 1;
    if (e.status !== "cancelled") m.revenue += Number(e.amount) || 0;
    months.set(k, m);
  }
  const rows = [...months.values()].sort((a, b) => a.month.localeCompare(b.month)).map((m) => ({ ...m, revenue: round2(m.revenue) }));
  return {
    summary: {},
    columns: [{ key: "month", label: "Month" }, { key: "total", label: "Enrolments" }, { key: "active", label: "Active" }, { key: "completed", label: "Completed" }, { key: "pending", label: "Pending" }, { key: "cancelled", label: "Cancelled" }, { key: "revenue", label: "Gross revenue" }],
    rows,
  };
};

const reportPerformance = async ({ from, to }) => {
  const [exams, attempts, assignments, submissions] = await Promise.all([
    Exam.find({}).select("title courseId passingMarks").lean(),
    ExamAttempt.find({ status: "submitted", submittedAt: { $gte: from, $lte: to } }).select("examId percentage passed timeTakenSeconds").lean(),
    Assignment.find({}).select("title courseId").lean(),
    Submission.find({ submittedAt: { $gte: from, $lte: to } }).select("assignmentId grade status").lean(),
  ]);
  const courseIds = [...new Set([...exams, ...assignments].map((x) => String(x.courseId)))];
  const courses = courseIds.length ? await Course.find({ _id: { $in: courseIds } }).select("title").lean() : [];
  const title = new Map(courses.map((c) => [String(c._id), c.title]));

  const examRows = exams.map((x) => {
    const rows = attempts.filter((a) => String(a.examId) === String(x._id));
    const scored = rows.filter((a) => typeof a.percentage === "number");
    const avg = scored.length ? scored.reduce((s, a) => s + a.percentage, 0) / scored.length : null;
    return {
      kind: "exam", name: x.title, course: title.get(String(x.courseId)) || "Unknown",
      submissions: rows.length,
      averagePercentage: avg === null ? null : round2(avg),
      passRatePercent: rows.length ? Math.round((rows.filter((a) => a.passed).length / rows.length) * 100) : null,
    };
  });
  const assignmentRows = assignments.map((x) => {
    const rows = submissions.filter((s) => String(s.assignmentId) === String(x._id));
    const graded = rows.filter((s) => typeof s.grade === "number");
    const avg = graded.length ? graded.reduce((s, r) => s + r.grade, 0) / graded.length : null;
    return {
      kind: "assignment", name: x.title, course: title.get(String(x.courseId)) || "Unknown",
      submissions: rows.length,
      averagePercentage: null,
      averageGrade: avg === null ? null : round2(avg),
      passRatePercent: null,
    };
  });
  return {
    summary: { note: "Exam percentages come from submitted attempts; assignment grades use the raw grade scale." },
    columns: [
      { key: "kind", label: "Type" }, { key: "name", label: "Name" }, { key: "course", label: "Course" },
      { key: "submissions", label: "Submissions" }, { key: "averagePercentage", label: "Avg %" },
      { key: "averageGrade", label: "Avg grade" }, { key: "passRatePercent", label: "Pass rate %" },
    ],
    rows: [...examRows, ...assignmentRows],
  };
};

const reportEngagement = async ({ from, to }) => {
  const now = new Date();
  const since7 = new Date(now.getTime() - 7 * DAY);
  const since30 = new Date(now.getTime() - 30 * DAY);
  const [students, enrolls, logs, attempts] = await Promise.all([
    Visiter.countDocuments({ role: "student" }),
    EnrolledUser.find({}).select("courseId userId lastAccessedAt completedLectures").lean(),
    StudyLog.find({ day: { $gte: dayKey(from), $lte: dayKey(to) } }).select("minutes").lean(),
    ExamAttempt.countDocuments({ startedAt: { $gte: from, $lte: to } }),
  ]);
  const active = (since) => new Set(enrolls.filter((e) => e.lastAccessedAt && new Date(e.lastAccessedAt) >= since).map((e) => String(e.userId))).size;
  const lecturesDone = enrolls.reduce((s, e) => s + (e.completedLectures || []).filter((c) => c.completedAt && new Date(c.completedAt) >= from && new Date(c.completedAt) <= to).length, 0);

  const byCourse = new Map();
  for (const e of enrolls) {
    const k = String(e.courseId);
    const agg = byCourse.get(k) || { courseId: k, activeStudents: 0, lecturesCompleted: 0 };
    if (e.lastAccessedAt && new Date(e.lastAccessedAt) >= from && new Date(e.lastAccessedAt) <= to) agg.activeStudents += 1;
    agg.lecturesCompleted += (e.completedLectures || []).filter((c) => c.completedAt && new Date(c.completedAt) >= from && new Date(c.completedAt) <= to).length;
    byCourse.set(k, agg);
  }
  const courses = byCourse.size ? await Course.find({ _id: { $in: [...byCourse.keys()] } }).select("title").lean() : [];
  const titles = new Map(courses.map((c) => [String(c._id), c.title]));
  const rows = [...byCourse.values()].map((r) => ({ course: titles.get(r.courseId) || "Deleted course", activeStudents: r.activeStudents, lecturesCompleted: r.lecturesCompleted }))
    .sort((a, b) => b.lecturesCompleted - a.lecturesCompleted);

  return {
    summary: {
      totalStudents: students,
      activeLast7Days: active(since7),
      activeLast30Days: active(since30),
      lecturesCompletedInPeriod: lecturesDone,
      studyMinutesInPeriod: logs.reduce((s, l) => s + (l.minutes || 0), 0),
      examAttemptsInPeriod: attempts,
    },
    columns: [{ key: "course", label: "Course" }, { key: "activeStudents", label: "Active students" }, { key: "lecturesCompleted", label: "Lectures completed" }],
    rows,
  };
};

const reportGrowth = async ({ from, to }) => {
  const [people, courses] = await Promise.all([
    Visiter.find({ createdAt: { $gte: from, $lte: to } }).select("role createdAt").lean(),
    Course.find({ createdAt: { $gte: from, $lte: to } }).select("createdAt").lean(),
  ]);
  const months = new Map();
  const touch = (k) => months.get(k) || months.set(k, { month: k, newStudents: 0, newInstructors: 0, coursesCreated: 0 }).get(k);
  for (const p of people) {
    const m = touch(monthKey(p.createdAt));
    if (p.role === "student") m.newStudents += 1;
    if (p.role === "instructor") m.newInstructors += 1;
  }
  for (const c of courses) touch(monthKey(c.createdAt)).coursesCreated += 1;
  const rows = [...months.values()].sort((a, b) => a.month.localeCompare(b.month));
  return {
    summary: { newUsersInPeriod: people.length },
    columns: [{ key: "month", label: "Month" }, { key: "newStudents", label: "New students" }, { key: "newInstructors", label: "New instructors" }, { key: "coursesCreated", label: "Courses created" }],
    rows,
  };
};

const REPORTS = {
  overview: reportOverview,
  users: reportUsers,
  courses: reportCourses,
  enrollments: reportEnrollments,
  performance: reportPerformance,
  engagement: reportEngagement,
  growth: reportGrowth,
};
const REPORT_TYPES = Object.keys(REPORTS);

const platformReport = async (type, range) => {
  if (!REPORTS[type]) throw new AppError(`Unknown report. Use one of: ${REPORT_TYPES.join(", ")}`, 400);
  const body = await REPORTS[type](range);
  return { type, range, ...body };
};

module.exports = { parseRange, revenueReport, revenueTable, platformReport, REPORT_TYPES, round2 };
