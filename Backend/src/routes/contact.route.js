const express = require("express");
const { submitContactMessage } = require("../controllers/contact.controller");
const { validateBody } = require("../middlewares/validate.middleware");
const { contactSchema } = require("../validators/contact.schema");
const { limitByIp } = require("../utils/rateLimit");

const router = express.Router();

// Public contact form endpoint — rate-limited per IP and validated with Zod.
router.post(
  "/",
  limitByIp("contact", 8, 15 * 60 * 1000),
  validateBody(contactSchema),
  submitContactMessage
);

module.exports = router;
