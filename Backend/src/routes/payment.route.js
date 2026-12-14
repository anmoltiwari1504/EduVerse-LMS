const express = require("express");
const router = express.Router();

const { protect } = require("../middlewares/auth.middleware.js");
const { authorizeRoles } = require("../middlewares/role.middleware.js");
const {
  createOrder,
  verifyPayment,
  getPaymentHistory,
} = require("../controllers/payment.controller.js");

// All payment routes require authentication and student role
router.use(protect, authorizeRoles("student"));

router.post("/order", createOrder);
router.post("/verify", verifyPayment);
router.get("/history", getPaymentHistory);

module.exports = router;
