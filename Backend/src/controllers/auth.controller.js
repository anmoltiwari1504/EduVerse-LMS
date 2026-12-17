const {
  registerVisiter,
  loginVisiter,
  refreshAccess,
  loginOrRegisterWithGoogle,
} = require("../services/auth.service.js");
const Visiter = require("../models/Visiter.model.js");
const AppError = require("../utils/AppError.js");
const emailVerification = require("../services/emailVerification.service.js");
const { getCookie, pick, isEmail } = require("../utils/helpers.js");
const { removeAvatarFile } = require("../utils/avatarUpload.js");

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.COOKIE_SAMESITE || "strict",
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

const setRefreshCookie = (res, token) => {
  if (token) res.cookie("refreshToken", token, cookieOptions());
};

// ================= REGISTER =================
exports.register = async (req, res, next) => {
  try {
    const result = await registerVisiter(req.body);

    if (result.pendingApproval) {
      return res.status(201).json({
        success: true,
        pendingApproval: true,
        message: "Application submitted. You can log in once an admin approves your instructor account.",
        visiter: result.visiter,
      });
    }

    setRefreshCookie(res, result.refreshToken);

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      accessToken: result.accessToken,
      visiter: result.visiter,
    });
  } catch (error) {
    next(error);
  }
};

// ================= EMAIL VERIFICATION (before sign-up) =================
exports.requestEmailCode = async (req, res, next) => {
  try {
    const result = await emailVerification.requestCode(req.body?.usermail, req.ip);
    res.status(200).json({
      success: true,
      message: "Verification code sent. Check your inbox.",
      expiresInSeconds: result.expiresInSeconds,
    });
  } catch (error) {
    next(error);
  }
};

exports.verifyEmailCode = async (req, res, next) => {
  try {
    const result = await emailVerification.verifyCode(req.body?.usermail, req.body?.code);
    res.status(200).json({
      success: true,
      message: "Email verified.",
      emailVerificationToken: result.verificationToken,
      expiresInSeconds: result.expiresInSeconds,
    });
  } catch (error) {
    next(error);
  }
};

// ================= LOGIN =================
exports.login = async (req, res, next) => {
  try {
    const result = await loginVisiter(req.body);

    if (result === "User Not Found") {
      return res.status(404).json({
        success: false,
        message: "User Not Found",
      });
    }

    setRefreshCookie(res, result.refreshToken);

    res.status(200).json({
      success: true,
      message: "Login successful",
      accessToken: result.accessToken,
      visiter: result.visiter,
    });
  } catch (error) {
    next(error);
  }
};

// ================= GOOGLE AUTH =================
exports.googleConfig = (req, res) => {
  res.status(200).json({
    success: true,
    clientId: process.env.GOOGLE_CLIENT_ID || "",
  });
};

exports.googleAuth = async (req, res, next) => {
  try {
    const result = await loginOrRegisterWithGoogle(req.body);

    if (result.pendingApproval) {
      return res.status(201).json({
        success: true,
        pendingApproval: true,
        message: "Application submitted. You can log in once an admin approves your instructor account.",
        visiter: result.visiter,
      });
    }

    setRefreshCookie(res, result.refreshToken);
    res.status(200).json({
      success: true,
      message: "Signed in with Google",
      accessToken: result.accessToken,
      visiter: result.visiter,
    });
  } catch (error) {
    next(error);
  }
};

// ================= REFRESH ACCESS TOKEN =================
// call when an API returns code TOKEN_EXPIRED. Needs withCredentials (refresh cookie).
exports.refresh = async (req, res, next) => {
  try {
    const result = await refreshAccess(getCookie(req, "refreshToken"));
    res.status(200).json({ success: true, accessToken: result.accessToken, visiter: result.visiter });
  } catch (error) {
    next(error);
  }
};

// ================= LOGOUT =================
exports.logout = (req, res) => {
  res.clearCookie("refreshToken", { ...cookieOptions(), maxAge: undefined });
  res.status(200).json({ success: true, message: "Logged out" });
};

// ================= CURRENT USER =================
exports.getMe = (req, res) => {
  res.status(200).json({ success: true, visiter: req.user });
};

// "avatar" is intentionally absent: photos are set only by the upload endpoint, never by a typed URL.
const PROFILE_FIELDS = [
  "firstname", "lastname", "usermail", "userphone", "dob",
  "collegename", "edulevel", "graduationcourse", "city", "expertise",
];

// used by student Profile page and admin Settings > Profile
exports.updateMe = async (req, res, next) => {
  try {
    const data = pick(req.body || {}, PROFILE_FIELDS);

    if (data.usermail !== undefined) {
      if (!isEmail(data.usermail)) throw new AppError("Enter a valid email address", 400);
      const normalized = data.usermail.trim().toLowerCase();
      if (normalized !== req.user.usermail) {
        emailVerification.assertEmailVerified(req.body?.emailVerificationToken, normalized);
        const taken = await Visiter.findOne({ usermail: normalized, _id: { $ne: req.user._id } });
        if (taken) throw new AppError("Email is already in use", 409);
        data.usermail = normalized;
      } else {
        delete data.usermail;
      }
    }
    // empty strings from the form should clear optional enums/dates instead of failing validation
    for (const k of ["edulevel", "dob"]) {
      if (data[k] === "") data[k] = undefined;
    }
    // firstname/lastname are required on the schema; ignore blank strings so partial updates never fail
    for (const k of ["firstname", "lastname"]) {
      if (data[k] !== undefined && !String(data[k]).trim()) delete data[k];
    }

    if (req.body?.password !== undefined && String(req.body.password).trim()) {
      const pw = String(req.body.password).trim();
      if (pw.length < 8) throw new AppError("Password must be at least 8 characters", 400);
      req.user.password = pw;
    }

    req.user.set(data);
    await req.user.save();

    res.status(200).json({ success: true, message: "Profile updated", visiter: req.user.toJSON() });
  } catch (error) {
    next(error);
  }
};

exports.uploadMyAvatar = async (req, res, next) => {
  try {
    if (!req.file) throw new AppError("Please choose an image to upload", 400);
    const user = await Visiter.findById(req.user._id);
    if (!user) throw new AppError("User not found", 404);

    const previous = user.avatar;
    user.avatar = `/uploads/avatars/${req.file.filename}`;
    await user.save();
    if (previous && previous !== user.avatar) removeAvatarFile(previous);

    res.status(200).json({ success: true, message: "Profile photo updated", visiter: user });
  } catch (error) {
    if (req.file) removeAvatarFile(`/uploads/avatars/${req.file.filename}`);
    next(error);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};

    if (!currentPassword || !newPassword) {
      throw new AppError("currentPassword and newPassword are required", 400);
    }
    if (String(newPassword).length < 8) {
      throw new AppError("New password must be at least 8 characters", 400);
    }

    const user = await Visiter.findById(req.user._id).select("+password");
    if (!(await user.comparePassword(currentPassword))) {
      throw new AppError("Current password is incorrect", 400);
    }

    user.password = newPassword; // hashed by the pre-save hook
    await user.save();

    res.status(200).json({ success: true, message: "Password changed successfully" });
  } catch (error) {
    next(error);
  }
};
