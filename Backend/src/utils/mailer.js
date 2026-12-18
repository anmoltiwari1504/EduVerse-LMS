const nodemailer = require("nodemailer");
const logger = require("./logger");

let transporter = null;
let cachedKey = "";

const getSender = () =>
  (process.env.EMAIL_FROM || process.env.MAIL_FROM || process.env.SMTP_USER || "").trim();

const smtpConfigured = () =>
  !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && getSender());

const getTransporter = () => {
  const host = (process.env.SMTP_HOST || "smtp.gmail.com").trim();
  const port = Number(process.env.SMTP_PORT) || 465;
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465;
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").trim();
  const key = `${host}|${port}|${secure}|${user}|${pass.length}`;

  if (!transporter || cachedKey !== key) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
    cachedKey = key;
  }
  return transporter;
};

const verifySmtp = async () => {
  if (!smtpConfigured()) {
    throw new Error("SMTP is not configured (set SMTP_HOST, SMTP_USER, SMTP_PASS, EMAIL_FROM)");
  }
  return getTransporter().verify();
};

/**
 * Centralized email sender using Gmail SMTP (Nodemailer).
 * - Configured (SMTP_HOST + SMTP_USER + SMTP_PASS + EMAIL_FROM/MAIL_FROM) -> sends real email.
 * - Missing config + NODE_ENV !== "production" -> logs message to console (local dev fallback).
 * - Missing config + NODE_ENV === "production" -> throws a safe error without leaking secrets.
 */
const sendEmail = async ({ to, subject, html, text, from }) => {
  const recipients = Array.isArray(to) ? to.filter(Boolean) : [to].filter(Boolean);
  if (!recipients.length) {
    throw new Error("Recipient email address (to) is required");
  }

  const sender = (from || getSender()).trim();

  if (!smtpConfigured()) {
    if (process.env.NODE_ENV === "production") {
      logger.error({ to: recipients, subject }, "Email delivery skipped: SMTP credentials missing in production");
      throw new Error("Email service is not configured (set SMTP_HOST, SMTP_USER, SMTP_PASS, EMAIL_FROM)");
    }
    logger.warn({ to: recipients, subject }, "[mail:dev] SMTP not configured; logging email to console");
    console.log(
      `\n[mail:dev] SMTP not configured, email NOT sent.\n  From: ${sender || "EduVerse"}\n  To: ${recipients.join(", ")}\n  Subject: ${subject}\n  ${String(text || "").replace(/\n/g, "\n  ")}\n`
    );
    return { success: true, dev: true, messageId: null, provider: "console" };
  }

  try {
    const info = await getTransporter().sendMail({
      from: sender,
      to: recipients.join(", "),
      subject,
      ...(html ? { html } : {}),
      ...(text ? { text } : {}),
      ...(!html && !text ? { text: subject || "" } : {}),
    });

    logger.info({ messageId: info.messageId, to: recipients, subject }, "Email sent via SMTP");
    return { success: true, messageId: info.messageId || null, provider: "smtp" };
  } catch (err) {
    logger.error(
      { code: err.code, responseCode: err.responseCode, to: recipients, subject, err: err.message },
      "SMTP email delivery failed"
    );
    throw err;
  }
};

module.exports = {
  sendEmail,
  sendMail: sendEmail,
  smtpConfigured,
  verifySmtp,
};
