require("dotenv").config();
const { sendEmail, resendConfigured } = require("./src/utils/mailer");

console.log("RESEND_API_KEY:", resendConfigured() ? "SET" : "MISSING");
console.log("EMAIL_FROM:", process.env.EMAIL_FROM || "EduVerse <onboarding@resend.dev>");
console.log("ADMIN_OTP_EMAIL:", process.env.ADMIN_OTP_EMAIL);

sendEmail({
  to: process.env.ADMIN_OTP_EMAIL,
  subject: "EduVerse Resend Test",
  text: "If you received this email, Resend HTTPS API is working in EduVerse LMS.",
  html: "<p>If you received this email, <strong>Resend HTTPS API</strong> is working in EduVerse LMS.</p>",
})
  .then((r) => console.log("SENT OK:", r))
  .catch((e) => {
    console.error("FAILED:", e.message);
    process.exit(1);
  });
