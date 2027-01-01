const { z } = require("zod");

// Allows optional leading +, digits, spaces, hyphens, dots, parentheses; requires 7-15 actual digits.
const PHONE_CHARS_RE = /^\+?[\d\s().-]+$/;

const contactSchema = z.object({
  fullName: z
    .string({ required_error: "Full name is required." })
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(120, "Full name cannot exceed 120 characters."),
  email: z
    .string({ required_error: "Email address is required." })
    .trim()
    .email("Please enter a valid email address.")
    .max(160, "Email address cannot exceed 160 characters."),
  phone: z
    .string({ required_error: "Phone number is required." })
    .trim()
    .min(1, "Phone number is required.")
    .max(30, "Phone number is too long.")
    .refine((val) => PHONE_CHARS_RE.test(val), {
      message: "Please enter a valid phone number (digits, +, spaces, or hyphens only).",
    })
    .refine((val) => {
      const digits = val.replace(/\D/g, "");
      return digits.length >= 7 && digits.length <= 15;
    }, {
      message: "Phone number must contain between 7 and 15 digits.",
    }),
  subject: z
    .string({ required_error: "Subject is required." })
    .trim()
    .min(3, "Subject must be at least 3 characters.")
    .max(160, "Subject cannot exceed 160 characters."),
  message: z
    .string({ required_error: "Message is required." })
    .trim()
    .min(10, "Message must be at least 10 characters.")
    .max(3000, "Message cannot exceed 3000 characters."),
});

module.exports = { contactSchema };
