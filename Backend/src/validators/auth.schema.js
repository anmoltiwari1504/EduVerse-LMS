const { z } = require("zod");

// Passwords that are too common to be useful, checked case-insensitively.
const COMMON_PASSWORDS = new Set([
  "password", "password1", "password123", "12345678", "123456789", "1234567890",
  "qwerty123", "iloveyou", "letmein1", "welcome1", "abc12345", "11111111", "admin123",
]);

const email = z
  .string({ error: "Email is required" })
  .trim()
  .min(1, "Email is required")
  .max(254, "Enter a valid email address")
  .email("Enter a valid email address")
  .transform((v) => v.toLowerCase());

// Used for NEW passwords only (sign-up, instructor apply, change password). Existing accounts can still log in.
const newPassword = z
  .string({ error: "Password is required" })
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters")
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Password must contain at least one letter and one number")
  .refine((p) => !COMMON_PASSWORDS.has(p.toLowerCase()), "This password is too common. Choose another one.");

// Login accepts any existing password length; the policy only applies to new passwords.
const loginPassword = z.string({ error: "Password is required" }).min(1, "Password is required").max(200);

const registerSchema = z.object({
  firstname: z.string({ error: "First name is required" }).trim().min(1, "First name is required").max(60),
  lastname: z.string({ error: "Last name is required" }).trim().min(1, "Last name is required").max(60),
  usermail: email,
  password: newPassword,
  userphone: z.string().trim().max(20).optional(),
  dob: z.union([z.string().max(30), z.null()]).optional(),
  collegename: z.string().trim().max(120).optional(),
  edulevel: z.enum(["UG", "PG", ""]).optional(),
  graduationcourse: z.string().trim().max(120).optional(),
  city: z.string().trim().max(80).optional(),
  expertise: z.string().trim().max(200).optional(),
  // any value is accepted here and ignored by the service: only "instructor" is honoured, everything else becomes student
  role: z.string().max(20).optional(),
  emailVerificationToken: z.string().max(2000).optional(),
});

const loginSchema = z.object({
  usermail: email,
  password: loginPassword,
});

const requestCodeSchema = z.object({
  usermail: email,
});

const verifyCodeSchema = z.object({
  usermail: email,
  code: z.string({ error: "Enter the 6-digit code" }).regex(/^\d{6}$/, "Enter the 6-digit code"),
});

const changePasswordSchema = z.object({
  currentPassword: loginPassword,
  newPassword,
});

const applySchema = registerSchema.extend({
  expertise: z.string({ error: "Tell us what you teach (expertise) to apply" })
    .trim().min(1, "Tell us what you teach (expertise) to apply").max(200),
});

const profileSchema = z.object({
  // blanks are allowed here: the controller ignores empty names instead of erasing them
  firstname: z.string().trim().max(60).optional(),
  lastname: z.string().trim().max(60).optional(),
  userphone: z.string().trim().max(20).optional(),
  dob: z.union([z.string().max(30), z.null()]).optional(),
  collegename: z.string().trim().max(120).optional(),
  edulevel: z.enum(["UG", "PG", ""]).optional(),
  graduationcourse: z.string().trim().max(120).optional(),
  city: z.string().trim().max(80).optional(),
});

const googleAuthSchema = z.object({
  credential: z.string({ error: "Google credential is required" }).min(1, "Google credential is required").max(4096),
  role: z.string().max(20).optional(),
});

module.exports = {
  COMMON_PASSWORDS,
  newPassword,
  registerSchema,
  loginSchema,
  requestCodeSchema,
  verifyCodeSchema,
  changePasswordSchema,
  applySchema,
  profileSchema,
  googleAuthSchema,
};
