const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Visiter = require("../models/Visiter.model");
const AdminOtp = require("../models/adminOtp.model");
const AdminSession = require("../models/adminSession.model");
const AppError = require("../utils/AppError");
const { sendMail } = require("../utils/mailer");
const buildOtpEmail = require("../utils/otpEmail");
const { generateAccessToken, generateRefreshToken } = require("../utils/generateToken");

const OTP_TTL_MINUTES = Number(process.env.OTP_TTL_MINUTES) || 5;
const OTP_TTL_MS = OTP_TTL_MINUTES * 60 * 1000;
const PASSWORD_STEP_MINUTES = 10;       // time allowed to type the password after the code was accepted
const MAX_CODE_ATTEMPTS = 5;
const MAX_PASSWORD_ATTEMPTS = 5;
const ADMIN_SESSION_HOURS = Number(process.env.ADMIN_SESSION_HOURS) || 12;

const secret = () => `${process.env.ADMIN_OTP_SECRET || process.env.JWT_ACCESS_SECRET}|admin-otp`;

// HMAC of the code, bound to the record id so a hash cannot be reused for another record
const hashCode = (recordId, code) =>
  crypto.createHmac("sha256", secret()).update(`${recordId}:${code}`).digest("hex");

const safeEqual = (a, b) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// same message for every failure so nothing about the account or code can be learned from it
const invalidCode = () => new AppError("Invalid or expired code. Request a new one if the problem continues.", 400, "OTP_INVALID");

const findAdmin = (email) =>
  Visiter.findOne({ usermail: String(email).trim().toLowerCase(), role: "admin", status: "active" });

/*
  Step 1. Always "succeeds" from the caller's point of view, whether or not the email belongs to an admin,
  so the endpoint cannot be used to discover admin emails.
  Returns an async `deliver()` for the controller to run AFTER responding (so response time is identical).
*/
const requestOtp = async (email, meta = {}) => {
  const admin = await findAdmin(email);
  if (!admin) return null;

  // only one live code at a time: kill any earlier unused ones
  await AdminOtp.updateMany({ adminId: admin._id, consumedAt: null }, { $set: { consumedAt: new Date() } });

  const code = crypto.randomInt(0, 1000000).toString().padStart(6, "0");
  const _id = new mongoose.Types.ObjectId();
  const sentTo = (process.env.ADMIN_OTP_EMAIL || admin.usermail).trim().toLowerCase();

  const record = await AdminOtp.create({
    _id,
    adminId: admin._id,
    sentTo,
    codeHash: hashCode(_id, code),
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
    ip: meta.ip,
    userAgent: meta.userAgent,
  });

  return async () => {
    try {
      const mail = buildOtpEmail({
        code,
        ttlMinutes: OTP_TTL_MINUTES,
        adminName: admin.firstname,
        loginEmail: admin.usermail,
        ip: meta.ip,
        userAgent: meta.userAgent,
        when: new Date(),
      });
      await sendMail({ to: sentTo, ...mail });
    } catch (err) {
      console.error("Admin OTP email failed:", err.message);
      // the code was never delivered: free the slot so the admin can retry right away
      await AdminOtp.deleteOne({ _id: record._id }).catch(() => {});
    }
  };
};

// Step 2. Checks the code, returns a short-lived token that unlocks the password step.
const verifyOtp = async (email, code) => {
  const admin = await findAdmin(email);
  if (!admin) throw invalidCode();

  const record = await AdminOtp.findOne({ adminId: admin._id, consumedAt: null, verifiedAt: null })
    .sort({ createdAt: -1 });

  if (!record || record.expiresAt < new Date() || record.attempts >= MAX_CODE_ATTEMPTS) throw invalidCode();

  if (!safeEqual(record.codeHash, hashCode(record._id, code))) {
    const attempts = record.attempts + 1;
    const update = { $inc: { attempts: 1 } };
    if (attempts >= MAX_CODE_ATTEMPTS) update.$set = { consumedAt: new Date() }; // burn it
    await AdminOtp.updateOne({ _id: record._id }, update);
    throw invalidCode();
  }

  record.verifiedAt = new Date();
  await record.save();

  const otpToken = jwt.sign(
    { purpose: "admin-otp" },
    secret(),
    { subject: String(admin._id), jwtid: String(record._id), expiresIn: `${PASSWORD_STEP_MINUTES}m`, audience: "admin-otp" }
  );

  return { otpToken, expiresInSeconds: PASSWORD_STEP_MINUTES * 60 };
};

// Step 3. Password check -> real session tokens.
const loginWithPassword = async (otpToken, password) => {
  const expired = () => new AppError("Your verification has expired. Please start again.", 401, "OTP_SESSION_INVALID");

  if (!otpToken || !password) throw new AppError("otpToken and password are required", 400);

  let decoded;
  try {
    decoded = jwt.verify(otpToken, secret(), { audience: "admin-otp" });
  } catch {
    throw expired();
  }

  const record = await AdminOtp.findById(decoded.jti);
  if (
    !record || !record.verifiedAt || record.consumedAt ||
    String(record.adminId) !== decoded.sub ||
    record.passwordAttempts >= MAX_PASSWORD_ATTEMPTS
  ) {
    throw expired();
  }

  const admin = await Visiter.findOne({ _id: decoded.sub, role: "admin", status: "active" }).select("+password");
  if (!admin) throw expired();

  if (!(await admin.comparePassword(password))) {
    const used = record.passwordAttempts + 1;
    const left = MAX_PASSWORD_ATTEMPTS - used;
    const update = { $inc: { passwordAttempts: 1 } };
    if (left <= 0) update.$set = { consumedAt: new Date() };
    await AdminOtp.updateOne({ _id: record._id }, update);

    if (left <= 0) throw new AppError("Too many incorrect passwords. Please start again.", 401, "OTP_SESSION_INVALID");
    throw new AppError(`Incorrect password. ${left} attempt${left === 1 ? "" : "s"} left.`, 401, "PASSWORD_INVALID");
  }

  // single use: the verification can never be replayed
  record.consumedAt = new Date();
  await record.save();

  const sessionId = crypto.randomBytes(24).toString("hex");
  const refreshMaxAgeMs = ADMIN_SESSION_HOURS * 60 * 60 * 1000;
  await AdminSession.create({
    adminId: admin._id,
    sessionId,
    expiresAt: new Date(Date.now() + refreshMaxAgeMs),
    lastActivityAt: new Date(),
  });

  const sessionExpiresIn = `${ADMIN_SESSION_HOURS}h`;
  return {
    accessToken: generateAccessToken(admin, { sid: sessionId }),
    refreshToken: generateRefreshToken(admin, sessionExpiresIn, { sid: sessionId }),
    refreshMaxAgeMs,
    visiter: admin.toJSON(),
  };
};

module.exports = {
  requestOtp, verifyOtp, loginWithPassword,
  OTP_TTL_SECONDS: OTP_TTL_MINUTES * 60,
};
