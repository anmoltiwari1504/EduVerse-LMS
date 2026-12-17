require("dotenv").config();
const nodemailer = require("nodemailer");

console.log("SMTP_HOST:", process.env.SMTP_HOST);
console.log("SMTP_USER:", process.env.SMTP_USER);
console.log("SMTP_PASS length:", (process.env.SMTP_PASS || "").length, "(16 hona chahiye)");
console.log("ADMIN_OTP_EMAIL:", process.env.ADMIN_OTP_EMAIL);

const t = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

t.sendMail({
  from: process.env.MAIL_FROM,
  to: process.env.ADMIN_OTP_EMAIL,
  subject: "EduVerse test",
  text: "Agar ye mail mili, SMTP sahi hai.",
})
  .then((r) => console.log("SENT OK:", r.response))
  .catch((e) => console.error("FAILED:", e.message));