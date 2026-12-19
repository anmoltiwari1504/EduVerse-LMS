require("dotenv").config();
const { sendEmail, verifySmtp, smtpConfigured } = require("./src/utils/mailer");

console.log("SMTP configured:", smtpConfigured());
console.log("SMTP_HOST:", process.env.SMTP_HOST);
console.log("SMTP_PORT:", process.env.SMTP_PORT);
console.log("SMTP_USER:", process.env.SMTP_USER);
console.log("ADMIN_OTP_EMAIL:", process.env.ADMIN_OTP_EMAIL);

(async () => {
  await verifySmtp();
  console.log("SMTP verify: OK");
  const r = await sendEmail({
    to: process.env.ADMIN_OTP_EMAIL || process.env.SMTP_USER,
    subject: "EduVerse SMTP Test",
    text: "If you received this email, Gmail SMTP (Nodemailer) is working in EduVerse LMS.",
    html: "<p>If you received this email, <strong>Gmail SMTP (Nodemailer)</strong> is working in EduVerse LMS.</p>",
  });
  console.log("SENT OK:", r);
})().catch((e) => {
  console.error("FAILED:", e.message);
  process.exit(1);
});
