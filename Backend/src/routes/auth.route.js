const express = require("express");
const router = express.Router();
const {
  register, login, refresh, logout, getMe, updateMe, uploadMyAvatar, changePassword, requestEmailCode, verifyEmailCode, googleAuth, googleConfig
} = require("../controllers/auth.controller.js");
const { protect } = require("../middlewares/auth.middleware.js");
const { avatarUpload, verifyAvatarContent } = require("../utils/avatarUpload.js");
const { validateBody } = require("../middlewares/validate.middleware.js");
const { limitByIp, limitBy } = require("../utils/rateLimit.js");
const S = require("../validators/auth.schema.js");

const FIFTEEN_MIN = 15 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;

// Rate limits run before validation so every attempt counts, including malformed ones.
// Login is limited per IP and per account, so one attacker cannot brute-force a single email from many IPs.
router.post("/email/request-code",
  limitByIp("email-code-req", 20, FIFTEEN_MIN),
  validateBody(S.requestCodeSchema),
  requestEmailCode);
router.post("/email/verify-code",
  limitByIp("email-code-verify", 30, FIFTEEN_MIN),
  validateBody(S.verifyCodeSchema),
  verifyEmailCode);
router.post("/register",
  limitByIp("register", 10, ONE_HOUR),
  validateBody(S.registerSchema),
  register);
router.post("/login",
  limitByIp("login-ip", 30, FIFTEEN_MIN),
  limitBy("login-account", 10, FIFTEEN_MIN, (req) => req.body?.usermail),
  validateBody(S.loginSchema),
  login);
router.get("/google/config", googleConfig);
router.post("/google",
  limitByIp("google-auth", 30, FIFTEEN_MIN),
  validateBody(S.googleAuthSchema),
  googleAuth);
router.post("/refresh", refresh);
router.post("/logout", logout);

router.get("/me", protect, getMe);
router.put("/me", protect, updateMe);
router.post("/me/avatar", protect, avatarUpload, verifyAvatarContent, uploadMyAvatar);
router.put("/change-password", protect, validateBody(S.changePasswordSchema), changePassword);

module.exports = router;
