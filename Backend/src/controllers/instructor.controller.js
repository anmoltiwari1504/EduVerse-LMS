const Course = require("../models/course.model.js");
const Visiter = require("../models/Visiter.model.js");
const AppError = require("../utils/AppError.js");
const { pick, isEmail } = require("../utils/helpers.js");
const { registerVisiter } = require("../services/auth.service.js");
const { notifyRole } = require("../services/notification.service.js");
const { studentCounts } = require("../services/course.service.js");

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.COOKIE_SAMESITE || "strict",
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

// fields an instructor applicant may fill in on the "Start Teaching" form
const APPLY_FIELDS = ["firstname", "lastname", "usermail", "password", "userphone", "city", "expertise", "emailVerificationToken"];
// fields an approved instructor may edit later from their dashboard
const PROFILE_FIELDS = ["firstname", "lastname", "userphone", "city", "expertise"];

// ================= APPLY (public) =================
// Creates an instructor account in "pending" state unless Admin > Settings auto-approves instructors.
exports.apply = async (req, res, next) => {
  try {
    const body = pick(req.body, APPLY_FIELDS);
    if (!body.expertise || !String(body.expertise).trim()) {
      throw new AppError("Tell us what you teach (expertise) to apply", 400);
    }

    const result = await registerVisiter({ ...body, role: "instructor" });

    if (result.pendingApproval) {
      notifyRole("admin", {
        type: "instructor_applied",
        title: "New instructor application",
        message: `${result.visiter.firstname} ${result.visiter.lastname || ""} applied to teach: ${body.expertise}`.trim(),
        link: "/anmol/instructors",
      });
      return res.status(201).json({
        success: true,
        pendingApproval: true,
        message: "Application submitted. You can sign in once an admin approves your instructor account.",
        visiter: result.visiter,
      });
    }

    res.cookie("refreshToken", result.refreshToken, cookieOptions());
    res.status(201).json({
      success: true,
      pendingApproval: false,
      message: "Instructor account created. Welcome to EduVerse!",
      accessToken: result.accessToken,
      visiter: result.visiter,
    });
  } catch (error) {
    next(error);
  }
};

// ================= DASHBOARD SUMMARY =================
exports.getMe = async (req, res, next) => {
  try {
    const courses = await Course.find({ instructorId: req.user._id }).select("_id isPublished").lean();
    const ids = courses.map((c) => c._id);
    const students = await studentCounts(ids);
    const totalStudents = [...students.values()].reduce((sum, n) => sum + n, 0);

    res.status(200).json({
      success: true,
      visiter: req.user,
      stats: {
        courses: courses.length,
        published: courses.filter((c) => c.isPublished).length,
        students: totalStudents,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ================= PROFILE =================
exports.updateProfile = async (req, res, next) => {
  try {
    const data = pick(req.body, PROFILE_FIELDS);

    for (const k of ["firstname", "lastname"]) {
      if (data[k] !== undefined && !String(data[k]).trim()) {
        throw new AppError(`${k} cannot be empty`, 400);
      }
    }

    const user = await Visiter.findById(req.user._id);
    if (!user) throw new AppError("User not found", 404);

    user.set(data);
    await user.save();

    res.status(200).json({ success: true, message: "Profile updated", visiter: user });
  } catch (error) {
    next(error);
  }
};

// ================= MY COURSES =================
exports.getCourses = async (req, res, next) => {
  try {
    const courses = await Course.find({ instructorId: req.user._id }).sort({ createdAt: -1 }).lean();
    const students = await studentCounts(courses.map((c) => c._id));

    res.status(200).json({
      success: true,
      courses: courses.map((c) => ({ ...c, students: students.get(String(c._id)) || 0 })),
    });
  } catch (error) {
    next(error);
  }
};
