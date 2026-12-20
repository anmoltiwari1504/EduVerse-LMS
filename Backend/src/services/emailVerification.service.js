const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const EmailOtp = require("../models/emailOtp.model");
const Visiter = require("../models/Visiter.model.js");
const AppError = require("../utils/AppError");
const { sendMail } = require("../utils/mailer");
const logger = require("../utils/logger");
const { hit } = require("../utils/rateLimit");
const { isEmail } = require("../utils/helpers");

const CODE_TTL_MINUTES = Number(process.env.EMAIL_CODE_TTL_MINUTES) || 10;
const MAX_WRONG_CODES = 5;
const REQUESTS_PER_15_MIN = 5;
const VERIFIED_TOKEN_MINUTES = 30;

const secret = () => `${process.env.JWT_ACCESS_SECRET}|email-verify`;
const normalize = (email) => String(email || "").trim().toLowerCase();
const hashCode = (email, code) =>
  crypto.createHmac("sha256", secret()).update(`${email}:${code}`).digest("hex");

const safeEqual = (a, b) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// Emails a 6-digit code to a new address. Refuses addresses that already have an account.
const requestCode = async (rawEmail, ip) => {
  const email = normalize(rawEmail);
  if (!isEmail(email)) throw new AppError("Enter a valid email address", 400);

  const limit = hit(`email-otp:${email}`, REQUESTS_PER_15_MIN, 15 * 60 * 1000);
  if (!limit.ok) {
    throw new AppError(`Too many codes requested. Try again in ${limit.retryAfter} seconds.`, 429, "RATE_LIMITED");
  }

  if (await Visiter.exists({ usermail: email })) {
    throw new AppError("This email already has an account. Sign in instead, or use a different email.", 409, "EMAIL_TAKEN");
  }

  const code = crypto.randomInt(0, 1000000).toString().padStart(6, "0");
  // a new code makes any older unused code for this address useless
  await EmailOtp.updateMany({ email, consumedAt: null }, { $set: { consumedAt: new Date() } });

  const record = await EmailOtp.create({
    email,
    codeHash: hashCode(email, code),
    expiresAt: new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000),
    ip,
  });

  try {
    await sendMail({
      to: email,
      subject: `${code} is your EduVerse verification code`,
      text: [
        "Hi,",
        "",
        `Your EduVerse verification code is: ${code}`,
        `It expires in ${CODE_TTL_MINUTES} minutes and can be used only once.`,
        "",
        "If you did not ask for this code, you can ignore this email.",
        "",
        "EduVerse",
      ].join("\n"),
    });
  } catch (err) {
    await EmailOtp.deleteOne({ _id: record._id }).catch(() => {});
    // the transport already logged host/port/code; the unusable OTP row is removed so no half-finished state remains
    logger.error({ code: err.code, responseCode: err.responseCode }, "Verification email could not be delivered; OTP discarded");
    throw new AppError("We could not send the verification email. Please try again.", 502, "MAIL_FAILED");
  }

  return { expiresInSeconds: CODE_TTL_MINUTES * 60 };
};

// Checks the code. On success returns a short-lived token that register and apply endpoints require.
const verifyCode = async (rawEmail, code) => {
  const email = normalize(rawEmail);
  if (!isEmail(email)) throw new AppError("Enter a valid email address", 400);

  const record = await EmailOtp.findOne({ email, consumedAt: null }).sort({ createdAt: -1 });
  if (!record || record.expiresAt <= new Date()) {
    throw new AppError("This code has expired. Request a new one.", 400, "OTP_EXPIRED");
  }
  if (record.attempts >= MAX_WRONG_CODES) {
    throw new AppError("Too many wrong codes. Request a new one.", 429, "OTP_LOCKED");
  }

  if (!safeEqual(record.codeHash, hashCode(email, String(code || "")))) {
    record.attempts += 1;
    await record.save();
    const left = MAX_WRONG_CODES - record.attempts;
    throw new AppError(
      left > 0 ? `Incorrect code. ${left} attempts left.` : "Too many wrong codes. Request a new one.",
      400,
      "OTP_INVALID"
    );
  }

  record.consumedAt = new Date();
  await record.save();

  const verificationToken = jwt.sign({ purpose: "email-verified", email }, secret(), {
    expiresIn: `${VERIFIED_TOKEN_MINUTES}m`,
    audience: "email-verify",
  });
  return { verificationToken, expiresInSeconds: VERIFIED_TOKEN_MINUTES * 60 };
};

// Throws unless the token was issued for exactly this address by verifyCode.
const assertEmailVerified = (token, rawEmail) => {
  const fail = () => new AppError("Please verify your email address first.", 400, "EMAIL_NOT_VERIFIED");
  if (!token) throw fail();
  let decoded;
  try {
    decoded = jwt.verify(token, secret(), { audience: "email-verify" });
  } catch {
    throw fail();
  }
  if (decoded.purpose !== "email-verified" || decoded.email !== normalize(rawEmail)) throw fail();
};

module.exports = { requestCode, verifyCode, assertEmailVerified };
