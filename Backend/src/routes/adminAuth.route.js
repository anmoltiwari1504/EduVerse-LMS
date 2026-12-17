const express = require("express");
const router = express.Router();

const ctrl = require("../controllers/adminAuth.controller");
const { limitByIp } = require("../utils/rateLimit");

const TEN_MIN = 10 * 60 * 1000;

// Public on purpose (this is the door), but throttled per IP. Per-email / per-code limits live in the controller + service.
router.post("/request-otp", limitByIp("admin-otp-req", 20, TEN_MIN), ctrl.requestOtp);
router.post("/verify-otp", limitByIp("admin-otp-verify", 30, TEN_MIN), ctrl.verifyOtp);
router.post("/login", limitByIp("admin-login", 20, TEN_MIN), ctrl.login);
router.post("/logout", ctrl.logout);

module.exports = router;
