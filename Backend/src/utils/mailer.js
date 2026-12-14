const nodemailer = require("nodemailer");

let transporter;

const smtpConfigured = () => !!(process.env.SMTP_HOST && process.env.MAIL_FROM);

const getTransporter = () => {
  if (transporter) return transporter;

  const port = Number(process.env.SMTP_PORT) || 587;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    // 465 = implicit TLS, 587 = STARTTLS (upgraded automatically when the server supports it)
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return transporter;
};

/*
  Sends an email.
  - SMTP configured (SMTP_HOST + MAIL_FROM)  -> real delivery.
  - Not configured + NODE_ENV !== "production" -> prints the message in the server console (local development only).
  - Not configured in production -> throws, so a missing mail setup is never silent.
*/
const sendMail = async ({ to, subject, text, html }) => {
  if (!smtpConfigured()) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Email is not configured (set SMTP_HOST, SMTP_USER, SMTP_PASS, MAIL_FROM)");
    }
    console.log(
      `\n[mail:dev] SMTP not configured, email NOT sent.\n  To: ${to}\n  Subject: ${subject}\n  ${String(text).replace(/\n/g, "\n  ")}\n`
    );
    return { dev: true };
  }

  return getTransporter().sendMail({ from: process.env.MAIL_FROM, to, subject, text, html });
};

module.exports = { sendMail, smtpConfigured };  
