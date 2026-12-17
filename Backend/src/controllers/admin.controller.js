const Visiter = require("../models/Visiter.model");
const Course = require("../models/course.model");
const EnrolledUser = require("../models/enrolledUser.model");
const Activity = require("../models/activity.model");
const AppError = require("../utils/AppError");
const { logActivity } = require("../utils/activity");
const { recordAudit } = require("../utils/audit");
const { dashboardOperations } = require("../services/adminDashboard.service");
const { sendMail } = require("../utils/mailer");
const { notifyUser } = require("../services/notification.service");
const { getSettings, updateSettings } = require("../utils/settings");
const { studentCounts } = require("../services/course.service");
const {
  assertId, escapeRegex, pick, parsePagination, pageMeta, isEmail,
  startOfMonth, percentChange, sendCSV,
} = require("../utils/helpers");

const ROLES = ["student", "instructor", "admin"];
const STATUSES = ["active", "pending", "blocked", "rejected"];

const userFilter = (query, forceRole) => {
  const filter = {};
  const role = forceRole || query.role;
  if (role && ROLES.includes(role)) filter.role = role;
  if (query.status && STATUSES.includes(query.status)) filter.status = query.status;
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search.trim()), "i");
    filter.$or = [{ firstname: rx }, { lastname: rx }, { usermail: rx }, { collegename: rx }];
  }
  return filter;
};

const sumAmount = async (match) => {
  const rows = await EnrolledUser.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);
  return rows[0]?.total || 0;
};

// ================= DASHBOARD =================
exports.getDashboard = async (req, res, next) => {
  try {
    const now = new Date();
    const thisMonth = startOfMonth(0, now);
    const lastMonth = startOfMonth(-1, now);
    // revenue chart window: ?months=6 (default) or ?months=12, counting the current month
    const months = Math.min(Math.max(parseInt(req.query.months, 10) || 6, 1), 12);
    const rangeStart = startOfMonth(-(months - 1), now);
    const paid = { $ne: "cancelled" };

    const [
      students, studentsNew, instructors, instructorsNew,
      activeCourses, coursesNew, revenueNow, revenuePrev,
      revenueRows, activity, pending, pendingCount, latest,
    ] = await Promise.all([
      Visiter.countDocuments({ role: "student" }),
      Visiter.countDocuments({ role: "student", createdAt: { $gte: thisMonth } }),
      Visiter.countDocuments({ role: "instructor", status: "active" }),
      Visiter.countDocuments({ role: "instructor", createdAt: { $gte: thisMonth } }),
      Course.countDocuments({ isPublished: true }),
      Course.countDocuments({ createdAt: { $gte: thisMonth } }),
      sumAmount({ status: paid, createdAt: { $gte: thisMonth } }),
      sumAmount({ status: paid, createdAt: { $gte: lastMonth, $lt: thisMonth } }),
      EnrolledUser.find({ status: paid, createdAt: { $gte: rangeStart } }).select("amount createdAt").lean(),
      Activity.find().sort({ createdAt: -1 }).limit(8).lean(),
      Visiter.find({ status: "pending" }).sort({ createdAt: -1 }).limit(5),
      Visiter.countDocuments({ status: "pending" }),
      EnrolledUser.find().sort({ createdAt: -1 }).limit(5)
        .populate("userId", "firstname lastname usermail")
        .populate("courseId", "title"),
    ]);

    // last N months (oldest first) for the revenue chart
    const buckets = [];
    for (let i = months - 1; i >= 0; i -= 1) {
      const d = startOfMonth(-i, now);
      buckets.push({
        key: `${d.getFullYear()}-${d.getMonth()}`,
        month: d.toLocaleString("en-US", { month: "short" }),
        year: d.getFullYear(),
        amount: 0,
      });
    }
    for (const r of revenueRows) {
      const d = new Date(r.createdAt);
      const b = buckets.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`);
      if (b) b.amount += r.amount || 0;
    }

    const operations = await dashboardOperations(now);
    res.status(200).json({
      success: true,
      operations,
      stats: {
        students: { value: students, change: percentChange(students, students - studentsNew), unit: "percent" },
        instructors: { value: instructors, change: percentChange(instructors, instructors - instructorsNew), unit: "percent" },
        activeCourses: { value: activeCourses, change: coursesNew, unit: "count" },
        revenue: { value: revenueNow, change: percentChange(revenueNow, revenuePrev), unit: "percent" },
      },
      revenueChart: buckets.map(({ month, year, amount }) => ({ month, year, amount })),
      recentActivity: activity,
      pendingApprovals: pending,
      pendingCount,
      latestEnrollments: latest.map((e) => ({
        id: e._id,
        student: e.userId ? `${e.userId.firstname} ${e.userId.lastname}` : "Deleted user",
        course: e.courseId?.title || "Deleted course",
        status: e.status,
        createdAt: e.createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
};

// ================= ACTIVITY =================
exports.getActivity = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
    const activity = await Activity.find().sort({ createdAt: -1 }).limit(limit).lean();
    res.status(200).json({ success: true, count: activity.length, activity });
  } catch (error) {
    next(error);
  }
};

// ================= USERS =================
// GET /users?search=&role=&status=&page=&limit=
exports.getAllUsers = async (req, res, next) => {
  try {
    const paging = parsePagination(req.query);
    const filter = userFilter(req.query);

    const [users, total] = await Promise.all([
      Visiter.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit),
      Visiter.countDocuments(filter),
    ]);

    res.status(200).json({ success: true, ...pageMeta(total, paging), users });
  } catch (error) {
    next(error);
  }
};

exports.exportUsers = async (req, res, next) => {
  try {
    const users = await Visiter.find(userFilter(req.query)).sort({ createdAt: -1 });
    sendCSV(
      res, "users.csv",
      ["Name", "Email", "Role", "Status", "Phone", "College", "City", "Joined"],
      users.map((u) => [u.name, u.usermail, u.role, u.status, u.userphone, u.collegename, u.city, u.createdAt])
    );
  } catch (error) {
    next(error);
  }
};

exports.getUserById = async (req, res, next) => {
  try {
    assertId(req.params.id, "user id");
    const user = await Visiter.findById(req.params.id);
    if (!user) throw new AppError("User not found", 404);

    const enrollments = await EnrolledUser.find({ userId: user._id })
      .sort({ createdAt: -1 })
      .populate("courseId", "title slug");

    res.status(200).json({
      success: true,
      user,
      enrollments: enrollments.map((e) => ({
        id: e._id,
        course: e.courseId?.title || "Deleted course",
        status: e.status,
        enrolledAt: e.createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
};

exports.createUser = async (req, res, next) => {
  try {
    const data = pick(req.body, [
      "firstname", "lastname", "usermail", "password", "role", "status",
      "userphone", "dob", "collegename", "edulevel", "graduationcourse", "city", "expertise",
    ]);

    if (!data.firstname || !data.lastname || !data.usermail || !data.password) {
      throw new AppError("firstname, lastname, usermail and password are required", 400);
    }
    if (!isEmail(data.usermail)) throw new AppError("Enter a valid email address", 400);
    if (String(data.password).length < 8) throw new AppError("Password must be at least 8 characters", 400);
    if (data.role && !ROLES.includes(data.role)) throw new AppError("Invalid role", 400);
    if (data.status && !STATUSES.includes(data.status)) throw new AppError("Invalid status", 400);

    data.usermail = data.usermail.trim().toLowerCase();
    if (data.role === "instructor" && (!data.status || data.status === "active")) data.approvedAt = new Date();

    const user = await Visiter.create(data);
    logActivity("signup", `Admin added ${user.name} as ${user.role}`, "green", req.user._id);

    res.status(201).json({ success: true, message: "User created", user });
  } catch (error) {
    next(error);
  }
};

exports.updateUser = async (req, res, next) => {
  try {
    assertId(req.params.id, "user id");
    const user = await Visiter.findById(req.params.id);
    if (!user) throw new AppError("User not found", 404);

    const data = pick(req.body, [
      "firstname", "lastname", "usermail", "role", "status",
      "userphone", "dob", "collegename", "edulevel", "graduationcourse", "city", "expertise",
    ]);

    const isSelf = String(user._id) === String(req.user._id);
    if (isSelf && (data.role !== undefined || data.status !== undefined)) {
      throw new AppError("You cannot change your own role or status", 400);
    }
    if (data.role !== undefined && !ROLES.includes(data.role)) throw new AppError("Invalid role", 400);
    if (data.status !== undefined && !STATUSES.includes(data.status)) throw new AppError("Invalid status", 400);

    if (data.usermail !== undefined) {
      if (!isEmail(data.usermail)) throw new AppError("Enter a valid email address", 400);
      data.usermail = data.usermail.trim().toLowerCase();
      const taken = await Visiter.findOne({ usermail: data.usermail, _id: { $ne: user._id } });
      if (taken) throw new AppError("Email is already in use", 409);
    }
    for (const k of ["edulevel", "dob"]) if (data[k] === "") data[k] = undefined;

    user.set(data);
    await user.save();

    res.status(200).json({ success: true, message: "User updated", user });
  } catch (error) {
    next(error);
  }
};

const setStatus = (status, verb, tone) => async (req, res, next) => {
  try {
    assertId(req.params.id, "user id");
    const user = await Visiter.findById(req.params.id);
    if (!user) throw new AppError("User not found", 404);

    if (String(user._id) === String(req.user._id)) throw new AppError("You cannot change your own account status", 400);
    if (status === "blocked" && user.role === "admin") throw new AppError("Admin accounts cannot be blocked", 400);

    let next_ = status;
    // unblocking an instructor who was never approved sends them back to the approval queue
    if (status === "active" && user.role === "instructor" && !user.approvedAt) next_ = "pending";

    user.status = next_;
    await user.save();

    logActivity(status === "blocked" ? "user_blocked" : "user_unblocked", `${user.name} was ${verb}`, tone, req.user._id);
    await recordAudit(req, {
      action: status === "blocked" ? "user.blocked" : "user.unblocked", resourceType: "user", resourceId: user._id,
      summary: `${user.name} was ${verb}`, details: { role: user.role, status: next_ },
    });

    res.status(200).json({ success: true, message: `User ${verb} successfully`, user });
  } catch (error) {
    next(error);
  }
};

exports.blockUser = setStatus("blocked", "blocked", "red");
exports.unblockUser = setStatus("active", "unblocked", "green");

// ================= INSTRUCTORS =================
exports.getAllInstructors = async (req, res, next) => {
  try {
    const paging = parsePagination(req.query, 50);
    const filter = userFilter(req.query, "instructor");

    const [instructors, total] = await Promise.all([
      Visiter.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit),
      Visiter.countDocuments(filter),
    ]);

    // courses + students per instructor (for the cards in the admin UI)
    const ids = instructors.map((i) => i._id);
    const courses = ids.length ? await Course.find({ instructorId: { $in: ids } }).select("_id instructorId").lean() : [];
    const counts = await studentCounts(courses.map((c) => c._id));

    const stat = new Map(ids.map((id) => [String(id), { courses: 0, students: 0 }]));
    for (const c of courses) {
      const s = stat.get(String(c.instructorId));
      s.courses += 1;
      s.students += counts.get(String(c._id)) || 0;
    }

    res.status(200).json({
      success: true,
      ...pageMeta(total, paging),
      instructors: instructors.map((i) => ({ ...i.toJSON(), ...stat.get(String(i._id)) })),
    });
  } catch (error) {
    next(error);
  }
};

exports.getPendingInstructors = async (req, res, next) => {
  try {
    const instructors = await Visiter.find({ role: "instructor", status: "pending" }).sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: instructors.length, instructors });
  } catch (error) {
    next(error);
  }
};

// Tells an instructor the result of their application: in-app notification plus email.
const notifyApplicant = async (user, { approved }) => {
  const siteUrl = (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim();
  const title = approved ? "Your instructor account is approved" : "Your instructor application was not approved";
  const message = approved
    ? "You can sign in now and start creating courses from your instructor dashboard."
    : "Thank you for applying. You can reply to our team from the Contact Us page for details.";

  notifyUser(user._id, { type: approved ? "instructor_approved" : "instructor_rejected", title, message, link: approved ? "/instructor" : "/contact" });

  try {
    await sendMail({
      to: user.usermail,
      subject: title,
      text: approved
        ? `Hi ${user.firstname},\n\n${message}\n\nSign in here: ${siteUrl}\n\nEduVerse`
        : `Hi ${user.firstname},\n\n${message}\n\nEduVerse`,
    });
  } catch (err) {
    console.error("instructor decision email failed:", err.message);
  }
};

exports.approveInstructor = async (req, res, next) => {
  try {
    assertId(req.params.id, "user id");
    const user = await Visiter.findById(req.params.id);
    if (!user) throw new AppError("User not found", 404);
    if (user.role !== "instructor") throw new AppError("User is not an instructor", 400);

    user.status = "active";
    user.approvedAt = new Date();
    await user.save();

    logActivity("instructor_approved", `${user.name} was approved as an instructor`, "green", req.user._id);
    notifyApplicant(user, { approved: true });
    await recordAudit(req, { action: "instructor.approved", resourceType: "user", resourceId: user._id, summary: `${user.name} approved as instructor` });

    res.status(200).json({ success: true, message: "Instructor approved successfully", user });
  } catch (error) {
    next(error);
  }
};

exports.rejectInstructor = async (req, res, next) => {
  try {
    assertId(req.params.id, "user id");
    const user = await Visiter.findById(req.params.id);
    if (!user) throw new AppError("User not found", 404);
    if (user.role !== "instructor") throw new AppError("User is not an instructor", 400);

    user.status = "rejected";
    await user.save();

    logActivity("instructor_rejected", `${user.name}'s instructor application was rejected`, "red", req.user._id);
    notifyApplicant(user, { approved: false });
    await recordAudit(req, { action: "instructor.rejected", resourceType: "user", resourceId: user._id, summary: `${user.name}'s instructor application rejected` });

    res.status(200).json({ success: true, message: "Instructor application rejected", user });
  } catch (error) {
    next(error);
  }
};

// ================= ENROLLMENTS =================
const enrollmentFilter = async (query) => {
  const filter = {};
  if (query.status && ["pending", "active", "cancelled", "completed"].includes(query.status)) {
    filter.status = query.status;
  }
  if (query.courseId) filter.courseId = assertId(query.courseId, "course id");
  if (query.userId) filter.userId = assertId(query.userId, "user id");

  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search.trim()), "i");
    const [users, courses] = await Promise.all([
      Visiter.find({ $or: [{ firstname: rx }, { lastname: rx }, { usermail: rx }] }).select("_id").lean(),
      Course.find({ title: rx }).select("_id").lean(),
    ]);
    filter.$or = [{ userId: { $in: users.map((u) => u._id) } }, { courseId: { $in: courses.map((c) => c._id) } }];
  }
  return filter;
};

exports.getAllEnrollments = async (req, res, next) => {
  try {
    const paging = parsePagination(req.query);
    const filter = await enrollmentFilter(req.query);

    const [rows, total] = await Promise.all([
      EnrolledUser.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit)
        .populate("userId", "firstname lastname usermail")
        .populate("courseId", "title slug"),
      EnrolledUser.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      ...pageMeta(total, paging),
      enrollments: rows.map((e) => ({
        id: e._id,
        student: e.userId ? { id: e.userId._id, name: `${e.userId.firstname} ${e.userId.lastname}`, email: e.userId.usermail } : null,
        course: e.courseId ? { id: e.courseId._id, title: e.courseId.title, slug: e.courseId.slug } : null,
        status: e.status,
        amount: e.amount,
        enrolledAt: e.createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
};

exports.exportEnrollments = async (req, res, next) => {
  try {
    const rows = await EnrolledUser.find(await enrollmentFilter(req.query)).sort({ createdAt: -1 })
      .populate("userId", "firstname lastname usermail")
      .populate("courseId", "title");
    sendCSV(
      res, "enrollments.csv",
      ["Student", "Email", "Course", "Status", "Amount", "Enrolled on"],
      rows.map((e) => [
        e.userId ? `${e.userId.firstname} ${e.userId.lastname}` : "",
        e.userId?.usermail, e.courseId?.title, e.status, e.amount, e.createdAt,
      ])
    );
  } catch (error) {
    next(error);
  }
};

const changeEnrollment = (status) => async (req, res, next) => {
  try {
    assertId(req.params.id, "enrollment id");
    const e = await EnrolledUser.findById(req.params.id);
    if (!e) throw new AppError("Enrollment not found", 404);
    e.status = status;
    await e.save();
    res.status(200).json({ success: true, message: `Enrollment ${status}`, enrollment: e });
  } catch (error) {
    next(error);
  }
};

exports.cancelEnrollment = changeEnrollment("cancelled");

exports.verifyEnrollment = async (req, res, next) => {
  try {
    assertId(req.params.id, "enrollment id");
    const e = await EnrolledUser.findById(req.params.id)
      .populate("userId", "firstname lastname usermail")
      .populate("courseId", "title slug");
    if (!e) throw new AppError("Enrollment not found", 404);
    if (e.status === "cancelled") throw new AppError("Cancelled enrollments cannot be verified", 409);

    e.status = "active";
    await e.save();

    const student = e.userId;
    const course = e.courseId;
    const studentName = student ? `${student.firstname || ""} ${student.lastname || ""}`.trim() || "Learner" : "Learner";
    const courseTitle = course?.title || "your course";
    const siteUrl = (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim();
    const learnUrl = course?.slug ? `${siteUrl}/course/${course.slug}/learn` : `${siteUrl}/student/courses`;

    if (student?._id) {
      logActivity("enrollment", `${studentName} was verified for “${courseTitle}”`, "green", student._id);
      notifyUser(student._id, {
        type: "enrollment_verified",
        title: "Course access granted",
        message: `Your purchase for ${courseTitle} is verified. You can start learning now!`,
        link: course?.slug ? `/course/${course.slug}/learn` : "/student/courses",
      });
    }

    await recordAudit(req, {
      action: "enrollment.verified",
      resourceType: "enrollment",
      resourceId: e._id,
      summary: `Verified enrollment for ${student?.usermail || "student"} in “${courseTitle}”`,
    });

    if (student?.usermail) {
      sendMail({
        to: student.usermail,
        subject: `Access granted: ${courseTitle} — EduVerse`,
        text: [
          `Hi ${studentName},`,
          "",
          `Great news! Your purchase for "${courseTitle}" has been verified by our admin team, and you now have full access to the course.`,
          "",
          `Start learning here: ${learnUrl}`,
          "",
          "EduVerse Team",
        ].join("\n"),
      }).catch((err) => {
        console.error("Enrollment verified email failed:", err.message);
      });
    }

    res.status(200).json({ success: true, message: "Enrollment verified and email sent to student", enrollment: e });
  } catch (error) {
    next(error);
  }
};

exports.updateEnrollmentStatus = async (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!["pending", "active", "cancelled", "completed"].includes(status)) {
      throw new AppError("Invalid status", 400);
    }
    return changeEnrollment(status)(req, res, next);
  } catch (error) {
    next(error);
  }
};

// ================= SETTINGS =================
exports.getSettings = async (req, res, next) => {
  try {
    const { allowRegistrations, autoApproveInstructors, emailNotifications, maintenanceMode } = await getSettings();
    res.status(200).json({ success: true, settings: { allowRegistrations, autoApproveInstructors, emailNotifications, maintenanceMode } });
  } catch (error) {
    next(error);
  }
};

exports.updateSettings = async (req, res, next) => {
  try {
    const { allowRegistrations, autoApproveInstructors, emailNotifications, maintenanceMode } = await updateSettings(req.body);
    res.status(200).json({
      success: true,
      message: "Settings saved",
      settings: { allowRegistrations, autoApproveInstructors, emailNotifications, maintenanceMode },
    });
  } catch (error) {
    next(error);
  }
};
