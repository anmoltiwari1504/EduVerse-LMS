const express = require("express");
const router = express.Router();
const {
  register, login, refresh, logout, getMe, updateMe, changePassword, requestEmailCode, verifyEmailCode
} = require("../controllers/auth.controller.js");
const { protect } = require("../middlewares/auth.middleware.js");

router.post("/email/request-code", requestEmailCode);
router.post("/email/verify-code", verifyEmailCode);
router.post("/register", register);
router.post("/login", login);
router.post("/refresh", refresh);
router.post("/logout", logout);

router.get("/me", protect, getMe);
router.put("/me", protect, updateMe);
router.put("/change-password", protect, changePassword);

module.exports = router;
