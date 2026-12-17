const { lectureVideoUrl } = require("../utils/mediaToken");
const EnrolledUser = require("../models/enrolledUser.model");
const Lecture = require("../models/lecture.model");
const Course = require("../models/course.model");
const Assignment = require("../models/assignment.model");
const Submission = require("../models/submission.model");
const Certificate = require("../models/certificate.model");
const StudyLog = require("../models/studyLog.model");
const Visiter = require("../models/Visiter.model");
const bcrypt = require("bcrypt");
const AppError = require("../utils/AppError");
const { logActivity } = require("../utils/activity");
const { lecturesByCourse, progressOf, issueCertificate } = require("../services/course.service");
const { notifyUser } = require("../services/notification.service");
const { positionsFor } = require("../services/learning.service");
const { removeAvatarFile } = require("../utils/avatarUpload");
const {
  assertId, escapeRegex, safeTz, dayKey, addDays, startOfMonth,
} = require("../utils/helpers");

const ACTIVE = ["active", "completed"];
const round1 = (n) => Math.round(n * 10) / 10;

// ---------- shared builders ----------

// every course the student is learning, with progress + next lesson
const loadMyCourses = async (userId) => {
  const rows = await EnrolledUser.find({ userId, status: { $in: ACTIVE } })
    .sort({ lastAccessedAt: -1, createdAt: -1 })
    .populate("courseId");

  const valid = rows.filter((e) => e.courseId);
  const lectures = await lecturesByCourse(valid.map((e) => e.courseId._id));

  return valid.map((e) => {
    const c = e.courseId;
    const ls = lectures.get(String(c._id)) || [];
    const p = progressOf(e, ls);
    const next = ls.find((l) => !p.doneIds.has(String(l._id)));
    return {
      enrollmentId: e._id,
      courseId: c._id,
      slug: c.slug,
      title: c.title,
      thumbnail: c.thumbnail,
      instructor: c.instructor,
      category: c.category,
      level: c.level,
      duration: c.duration,
      status: e.status, // active | completed
      progress: p.progress,
      completedLessons: p.completedLessons,
      totalLessons: p.totalLessons,
      nextLesson: next ? { id: next._id, title: next.title } : null,
      lastAccessedAt: e.lastAccessedAt || null,
      enrolledAt: e.createdAt,
      _enrollment: e, // internal, stripped before sending
      _done: p.doneEntries, // internal, stripped before sending
    };
  });
};

const strip = ({ _enrollment, _done, ...rest }) => rest;

// assignments of the student's courses with a derived status: pending | submitted | graded | missed
const loadMyAssignments = async (userId, courseIds, titles = new Map()) => {
  if (!courseIds.length) return [];
  const assignments = await Assignment.find({ courseId: { $in: courseIds } }).lean();
  const subs = assignments.length
    ? await Submission.find({ studentId: userId, assignmentId: { $in: assignments.map((a) => a._id) } }).lean()
    : [];
  const subMap = new Map(subs.map((s) => [String(s.assignmentId), s]));
  const now = new Date();

  return assignments.map((a) => {
    const sub = subMap.get(String(a._id));
    let status = "pending";
    if (sub) status = sub.status === "graded" ? "graded" : "submitted";
    else if (new Date(a.dueDate) < now) status = "missed";
    return {
      id: a._id,
      title: a.title,
      description: a.description,
      courseId: a.courseId,
      course: titles.get(String(a.courseId)) || "",
      dueDate: a.dueDate,
      maxScore: a.maxScore,
      status,
      submittedAt: sub?.submittedAt || null,
      grade: sub?.grade ?? null,
      feedback: sub?.feedback || null,
    };
  });
};

// pending first (soonest due), then everything else (latest due first)
const sortAssignments = (list) =>
  list.sort((a, b) => {
    const ap = a.status === "pending";
    const bp = b.status === "pending";
    if (ap !== bp) return ap ? -1 : 1;
    return ap ? new Date(a.dueDate) - new Date(b.dueDate) : new Date(b.dueDate) - new Date(a.dueDate);
  });

const titleMap = (items) => new Map(items.map((i) => [String(i.courseId), i.title]));

// consecutive learning days ending today (or yesterday)
const computeStreak = (daySet, todayKey) => {
  let cursor = daySet.has(todayKey) ? todayKey : addDays(todayKey, -1);
  let streak = 0;
  while (daySet.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
};

// ================= DASHBOARD =================
exports.getDashboard = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const tz = safeTz(req.query.tz);
    const todayKey = dayKey(new Date(), tz);
    const dow = new Date(`${todayKey}T00:00:00Z`).getUTCDay(); // 0 = Sunday
    const monday = addDays(todayKey, -((dow + 6) % 7));
    const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
    const monthStartKey = `${todayKey.slice(0, 8)}01`;
    const monthStart = startOfMonth(0);

    const [mine, certCount, certMonth, logs] = await Promise.all([
      loadMyCourses(userId),
      Certificate.countDocuments({ userId }),
      Certificate.countDocuments({ userId, issuedAt: { $gte: monthStart } }),
      StudyLog.find({ userId }).select("day minutes").lean(),
    ]);

    // study minutes: total, this month, per weekday
    let totalMin = 0;
    let monthMin = 0;
    const perDay = new Map();
    const studyDays = new Set();
    for (const l of logs) {
      totalMin += l.minutes;
      if (l.day >= monthStartKey) monthMin += l.minutes;
      perDay.set(l.day, (perDay.get(l.day) || 0) + l.minutes);
      if (l.minutes > 0) studyDays.add(l.day);
    }

    // lessons done (total / this month) + their days count towards the streak
    let lessons = 0;
    let lessonsMonth = 0;
    for (const m of mine) {
      lessons += m.completedLessons;
      for (const c of m._done) {
        if (new Date(c.completedAt) >= monthStart) lessonsMonth += 1;
        studyDays.add(dayKey(c.completedAt, tz));
      }
    }

    const enrolledMonth = mine.filter((m) => new Date(m.enrolledAt) >= monthStart).length;
    const inProgress = mine.filter((m) => m.status === "active");

    const allAssignments = await loadMyAssignments(userId, mine.map((m) => m.courseId), titleMap(mine));
    const now = new Date();

    res.status(200).json({
      success: true,
      student: { id: req.user._id, name: req.user.name, firstname: req.user.firstname },
      stats: {
        enrolledCourses: { value: mine.length, change: enrolledMonth },
        hoursLearned: { value: round1(totalMin / 60), change: round1(monthMin / 60) },
        completedLessons: { value: lessons, change: lessonsMonth },
        certificates: { value: certCount, change: certMonth },
      },
      streak: computeStreak(studyDays, todayKey),
      highlight: inProgress[0]
        ? { title: inProgress[0].title, slug: inProgress[0].slug, progress: inProgress[0].progress }
        : null,
      continueLearning: inProgress.slice(0, 3).map(strip),
      upcoming: sortAssignments(allAssignments.filter((a) => a.status === "pending" && new Date(a.dueDate) >= now))
        .slice(0, 5)
        .map((a) => ({ type: "assignment", id: a.id, title: a.title, course: a.course, dueDate: a.dueDate })),
      weeklyStudy: week.map((d) => ({
        day: new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
        date: d,
        hours: round1((perDay.get(d) || 0) / 60),
        isToday: d === todayKey,
      })),
      assignments: sortAssignments(allAssignments).slice(0, 4),
    });
  } catch (error) {
    next(error);
  }
};

// ================= MY COURSES =================
// GET /courses?status=active|completed&search=
exports.getMyCourses = async (req, res, next) => {
  try {
    let items = await loadMyCourses(req.user._id);
    const { status, search } = req.query;

    if (status === "active" || status === "completed") items = items.filter((i) => i.status === status);
    if (search) {
      const rx = new RegExp(escapeRegex(search.trim()), "i");
      items = items.filter((i) => rx.test(i.title) || rx.test(i.instructor || ""));
    }

    res.status(200).json({ success: true, count: items.length, courses: items.map(strip) });
  } catch (error) {
    next(error);
  }
};

// one enrolled course with every lecture (for the Learn page)
exports.getMyCourse = async (req, res, next) => {
  try {
    assertId(req.params.courseId, "course id");
    const mine = await loadMyCourses(req.user._id);
    const item = mine.find((m) => String(m.courseId) === req.params.courseId);
    if (!item) throw new AppError("You are not enrolled in this course", 403);

    const lectures = (await lecturesByCourse([item.courseId])).get(String(item.courseId)) || [];
    const done = progressOf(item._enrollment, lectures).doneIds;
    const positions = await positionsFor(req.user._id, item.courseId);

    res.status(200).json({
      success: true,
      course: strip(item),
      // saved video positions per lecture id (used to resume playback)
      positions,
      lectures: lectures.map((l) => ({
        id: l._id,
        title: l.title,
        // uploaded videos come back as a short-lived signed URL; external links are returned as stored
        videoUrl: lectureVideoUrl(l),
        notes: l.notes,
        order: l.lectureOrder,
        section: l.section || "General",
        isFreePreview: !!l.isFreePreview,
        completed: done.has(String(l._id)),
      })),
    });
  } catch (error) {
    next(error);
  }
};

// POST /courses/:courseId/lectures/:lectureId/complete   body: { completed: true|false }
exports.completeLecture = async (req, res, next) => {
  try {
    const { courseId, lectureId } = req.params;
    assertId(courseId, "course id");
    assertId(lectureId, "lecture id");

    const enrollment = await EnrolledUser.findOne({ userId: req.user._id, courseId, status: { $in: ACTIVE } });
    if (!enrollment) throw new AppError("You are not enrolled in this course", 403);

    const lecture = await Lecture.findOne({ _id: lectureId, courseId });
    if (!lecture) throw new AppError("Lecture not found in this course", 404);

    const completed = req.body?.completed !== false;
    const has = enrollment.completedLectures.some((c) => String(c.lectureId) === String(lecture._id));

    // idempotent: marking the same lecture twice never creates a second entry
    if (completed && !has) {
      enrollment.completedLectures.push({ lectureId: lecture._id, completedAt: new Date() });
    } else if (!completed && has) {
      enrollment.completedLectures = enrollment.completedLectures.filter(
        (c) => String(c.lectureId) !== String(lecture._id)
      );
    }
    enrollment.lastAccessedAt = new Date();

    const lectures = (await lecturesByCourse([courseId])).get(String(courseId)) || [];
    const p = progressOf(enrollment, lectures);

    let certificate = null;
    if (p.totalLessons > 0 && p.completedLessons === p.totalLessons) {
      if (enrollment.status !== "completed") {
        enrollment.status = "completed";
        enrollment.completedAt = new Date();
      }
      const course = await Course.findById(courseId);
      if (course) {
        const issued = await issueCertificate(req.user, course);
        if (issued.created) {
          notifyUser(req.user._id, {
            type: "certificate",
            title: "Certificate issued",
            message: `Congratulations! Your certificate for ${course.title} is ready.`,
            link: "/student/certificates",
          });
        }
        certificate = issued.certificate;
      }
      if (issued.created) {
        logActivity("certificate", `${req.user.name} completed “${course.title}”`, "green", req.user._id);
      }
    } else if (enrollment.status === "completed") {
      // a lesson was un-ticked: back to "in progress" (an issued certificate is kept)
      enrollment.status = "active";
      enrollment.completedAt = undefined;
    }
    await enrollment.save();

    

    res.status(200).json({
      success: true,
      lectureId,
      completed,
      progress: p.progress,
      completedLessons: p.completedLessons,
      totalLessons: p.totalLessons,
      status: enrollment.status,
      certificate,
    });
  } catch (error) {
    next(error);
  }
};

// ================= STUDY TIME =================
// POST /study-time   body: { minutes, courseId? }    (+ optional ?tz=Asia/Kolkata)
exports.logStudyTime = async (req, res, next) => {
  try {
    const minutes = Math.round(Number(req.body?.minutes));
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 600) {
      throw new AppError("minutes must be between 1 and 600", 400);
    }

    let courseId = null;
    if (req.body.courseId) {
      assertId(req.body.courseId, "course id");
      const e = await EnrolledUser.findOne({ userId: req.user._id, courseId: req.body.courseId, status: { $in: ACTIVE } });
      if (!e) throw new AppError("You are not enrolled in this course", 403);
      courseId = e.courseId;
      await EnrolledUser.updateOne({ _id: e._id }, { $set: { lastAccessedAt: new Date() } });
    }

    const day = dayKey(new Date(), safeTz(req.query.tz || req.body.tz));
    const log = await StudyLog.findOneAndUpdate(
      { userId: req.user._id, courseId, day },
      { $inc: { minutes } },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );

    res.status(200).json({ success: true, day, minutesToday: log.minutes });
  } catch (error) {
    next(error);
  }
};

// ================= ASSIGNMENTS =================
// GET /assignments?status=pending|submitted|graded|missed&search=
exports.getMyAssignments = async (req, res, next) => {
  try {
    const mine = await loadMyCourses(req.user._id);
    let list = await loadMyAssignments(req.user._id, mine.map((m) => m.courseId), titleMap(mine));

    const { status, search } = req.query;
    if (status === "submitted") list = list.filter((a) => a.status === "submitted" || a.status === "graded");
    else if (["pending", "graded", "missed"].includes(status)) list = list.filter((a) => a.status === status);
    if (search) {
      const rx = new RegExp(escapeRegex(search.trim()), "i");
      list = list.filter((a) => rx.test(a.title) || rx.test(a.course));
    }

    res.status(200).json({ success: true, count: list.length, assignments: sortAssignments(list) });
  } catch (error) {
    next(error);
  }
};

// POST /assignments/:assignmentId/submit   body: { content?, fileUrl? }
exports.submitAssignment = async (req, res, next) => {
  try {
    assertId(req.params.assignmentId, "assignment id");
    const assignment = await Assignment.findById(req.params.assignmentId);
    if (!assignment) throw new AppError("Assignment not found", 404);

    const enrolled = await EnrolledUser.findOne({ userId: req.user._id, courseId: assignment.courseId, status: { $in: ACTIVE } });
    if (!enrolled) throw new AppError("You are not enrolled in this course", 403);

    const content = (req.body?.content || "").trim();
    const fileUrl = (req.body?.fileUrl || "").trim();
    if (!content && !fileUrl) throw new AppError("Add your answer text or a file link", 400);

    if (new Date() > new Date(assignment.dueDate)) {
      throw new AppError("The deadline for this assignment has passed", 400);
    }

    const existing = await Submission.findOne({ assignmentId: assignment._id, studentId: req.user._id });
    if (existing?.status === "graded") throw new AppError("This submission is already graded", 400);

    const submission = await Submission.findOneAndUpdate(
      { assignmentId: assignment._id, studentId: req.user._id },
      { $set: { content, fileUrl, submittedAt: new Date(), status: "submitted" } },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );

    res.status(200).json({ success: true, message: "Assignment submitted", submission });
  } catch (error) {
    next(error);
  }
};

// ================= CERTIFICATES =================
const certView = (c) => ({
  id: c._id,
  courseId: c.courseId,
  courseTitle: c.courseTitle,
  studentName: c.studentName,
  code: c.code,
  issuedAt: c.issuedAt,
});

exports.getMyCertificates = async (req, res, next) => {
  try {
    const certs = await Certificate.find({ userId: req.user._id }).sort({ issuedAt: -1 });
    res.status(200).json({ success: true, count: certs.length, certificates: certs.map(certView) });
  } catch (error) {
    next(error);
  }
};

exports.getMyCertificate = async (req, res, next) => {
  try {
    assertId(req.params.id, "certificate id");
    const cert = await Certificate.findOne({ _id: req.params.id, userId: req.user._id });
    if (!cert) throw new AppError("Certificate not found", 404);
    res.status(200).json({ success: true, certificate: certView(cert) });
  } catch (error) {
    next(error);
  }
};

// ================= PROFILE =================
exports.getProfile = async (req, res, next) => {
  try {
    const user = await Visiter.findById(req.user._id);
    if (!user) throw new AppError("User not found", 404);
    res.status(200).json({ success: true, user });
  } catch (error) {
    next(error);
  }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const { firstname, lastname, userphone, dob, collegename, edulevel, graduationcourse, city } = req.body;
    const user = await Visiter.findById(req.user._id);
    if (!user) throw new AppError("User not found", 404);

    if (firstname) user.firstname = firstname.trim();
    if (lastname) user.lastname = lastname.trim();
    if (userphone !== undefined) user.userphone = userphone;
    if (dob !== undefined) user.dob = dob ? new Date(dob) : undefined;
    if (collegename !== undefined) user.collegename = collegename;
    if (edulevel !== undefined) user.edulevel = edulevel || undefined;
    if (graduationcourse !== undefined) user.graduationcourse = graduationcourse;
    if (city !== undefined) user.city = city;

    await user.save();
    res.status(200).json({ success: true, message: "Profile updated successfully", user });
  } catch (error) {
    next(error);
  }
};

exports.uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) throw new AppError("Please choose an image to upload", 400);
    const user = await Visiter.findById(req.user._id);
    if (!user) throw new AppError("User not found", 404);

    const previous = user.avatar;
    user.avatar = `/uploads/avatars/${req.file.filename}`;
    await user.save();
    if (previous && previous !== user.avatar) removeAvatarFile(previous);

    res.status(200).json({ success: true, message: "Profile photo updated", user });
  } catch (error) {
    next(error);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      throw new AppError("Current and new passwords are required", 400);
    }
    if (newPassword.length < 8) {
      throw new AppError("New password must be at least 8 characters", 400);
    }

    const user = await Visiter.findById(req.user._id).select("+password");
    if (!user) throw new AppError("User not found", 404);

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      throw new AppError("Current password is incorrect", 400);
    }

    user.password = newPassword;
    await user.save();

    res.status(200).json({ success: true, message: "Password updated successfully" });
  } catch (error) {
    next(error);
  }
};
