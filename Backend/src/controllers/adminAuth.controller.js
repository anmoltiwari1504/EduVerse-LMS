const jwt = require("jsonwebtoken");
const AppError = require("../utils/AppError");
const { isEmail, getCookie } = require("../utils/helpers");
const { hit } = require("../utils/rateLimit");
const svc = require("../services/adminAuth.service");
const AdminSession = require("../models/adminSession.model");

const RESEND_SECONDS = 60;

const cookieOptions = (maxAge) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.COOKIE_SAMESITE || "strict",
  maxAge,
});

// POST /request-otp   { email }
exports.requestOtp = async (req, res, next) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!isEmail(email)) throw new AppError("Enter a valid email address", 400);

    // limits apply to EVERY email equally, so hitting one never reveals which emails are admins
    const cooldown = hit(`otp-cd:${email}`, 1, RESEND_SECONDS * 1000);
    if (!cooldown.ok) {
      res.set("Retry-After", String(cooldown.retryAfter));
      return res.status(429).json({
        success: false,
        message: `Please wait ${cooldown.retryAfter}s before requesting another code.`,
        code: "OTP_COOLDOWN",
        retryAfter: cooldown.retryAfter,
      });
    }
    const hourly = hit(`otp-hr:${email}`, 5, 60 * 60 * 1000);
    if (!hourly.ok) {
      res.set("Retry-After", String(hourly.retryAfter));
      return res.status(429).json({
        success: false,
        message: "Too many codes requested. Try again later.",
        code: "RATE_LIMITED",
        retryAfter: hourly.retryAfter,
      });
    }

    const deliver = await svc.requestOtp(email, { ip: req.ip, userAgent: req.get("user-agent") });

    // identical answer for admins and non-admins; the email is sent after responding
    res.status(200).json({
      success: true,
      message: "If this email belongs to an administrator, a 6-digit verification code has been sent.",
      expiresInSeconds: svc.OTP_TTL_SECONDS,
      resendAfterSeconds: RESEND_SECONDS,
    });

    if (deliver) deliver();
  } catch (error) {
    next(error);
  }
};

// POST /verify-otp   { email, code }
exports.verifyOtp = async (req, res, next) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const code = String(req.body?.code || "").trim();
    if (!isEmail(email) || !/^\d{6}$/.test(code)) throw new AppError("Enter the 6-digit code", 400);

    const result = await svc.verifyOtp(email, code);
    res.status(200).json({ success: true, message: "Code verified", ...result });
  } catch (error) {
    next(error);
  }
};

// POST /login   { otpToken, password }
exports.login = async (req, res, next) => {
  try {
    const result = await svc.loginWithPassword(req.body?.otpToken, req.body?.password);

    res.cookie("refreshToken", result.refreshToken, cookieOptions(result.refreshMaxAgeMs));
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

// POST /logout  (supports normal fetch + navigator.sendBeacon on tab close)
exports.logout = async (req, res, next) => {
  try {
    let sid = null;
    const header = req.headers.authorization;
    const token = header && header.startsWith("Bearer") ? header.split(" ")[1] : req.body?.token;
    if (token) {
      try {
        sid = jwt.verify(token, process.env.JWT_ACCESS_SECRET)?.sid;
      } catch {
        // ignore expired access token; fall back to refresh cookie
      }
    }
    if (!sid) {
      const refresh = getCookie(req, "refreshToken");
      if (refresh) {
        try {
          sid = jwt.verify(refresh, process.env.JWT_REFRESH_SECRET)?.sid;
        } catch {
          // ignore
        }
      }
    }
    if (sid) {
      await AdminSession.updateOne({ sessionId: sid, revokedAt: null }, { $set: { revokedAt: new Date() } }).catch(() => {});
    }
    res.clearCookie("refreshToken", { ...cookieOptions(), maxAge: undefined });
    res.status(200).json({ success: true, message: "Admin logged out" });
  } catch (error) {
    next(error);
  }
};
