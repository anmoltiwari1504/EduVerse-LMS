const express = require("express");
const router = express.Router();

const { protect } = require("../middlewares/auth.middleware.js");
const { authorizeRoles } = require("../middlewares/role.middleware.js");
const {
  createOrder,
  verifyPayment,
  markPaymentFailed,
  getPaymentHistory,
  applyCoupon,
} = require("../controllers/payment.controller.js");

// All payment routes require authentication (student or instructor)
router.use(protect, authorizeRoles("student", "instructor"));

router.post("/apply-coupon", applyCoupon);
router.post("/order", createOrder);
router.post("/verify", verifyPayment);
router.post("/failed", markPaymentFailed);
router.get("/history", getPaymentHistory);

module.exports = router;
