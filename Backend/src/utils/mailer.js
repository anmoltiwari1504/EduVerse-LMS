const nodemailer = require("nodemailer");
const logger = require("./logger");

let transporter = null;
let cachedKey = "";

const getSender = () =>
  (process.env.EMAIL_FROM || process.env.MAIL_FROM || process.env.SMTP_USER || "").trim();

const smtpConfigured = () =>
  !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && getSender());

const parseBool = (value) => {
  if (value === undefined || value === null || String(value).trim() === "") return undefined;
  return ["true", "1", "yes", "on"].includes(String(value).trim().toLowerCase());
};

// Reads SMTP settings from the environment. Port 465 defaults to implicit TLS, every other port uses STARTTLS.
const getSmtpSettings = () => {
  const host = (process.env.SMTP_HOST || "smtp.gmail.com").trim();
  const parsedPort = parseInt(process.env.SMTP_PORT, 10);
  const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 465;
  const secure = parseBool(process.env.SMTP_SECURE) ?? port === 465;
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").trim();
  return { host, port, secure, user, pass };
};

const getTransporter = () => {
  const { host, port, secure, user, pass } = getSmtpSettings();
  const key = `${host}|${port}|${secure}|${user}|${pass.length}`;

  if (!transporter || cachedKey !== key) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      // never fall back to an unencrypted session when the server offers STARTTLS
      ...(secure ? {} : { requireTLS: true }),
      auth: { user, pass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
    cachedKey = key;
  }
  return transporter;
};

// Turns a raw Nodemailer error into a short, secret-free hint for the logs.
const describeSmtpError = (err) => {
  const { host, port } = getSmtpSettings();
  if (err.code === "EAUTH" || err.responseCode === 535) {
    return "SMTP login rejected: check SMTP_USER / SMTP_PASS (Gmail needs a 16-character App Password; Brevo/SendGrid need their SMTP key)";
  }
  if (["ETIMEDOUT", "ECONNECTION", "ECONNREFUSED", "ESOCKET", "EDNS", "ENOTFOUND"].includes(err.code)) {
    return `Cannot reach ${host}:${port}. On Render free instances outbound SMTP ports 25, 465 and 587 are blocked: use a provider that offers SMTP on port 2525, or upgrade the Render instance`;
  }
  if (err.code === "EENVELOPE" || err.responseCode === 550 || err.responseCode === 553) {
    return "SMTP server rejected the sender or recipient: check that EMAIL_FROM is a verified sender at your SMTP provider";
  }
  return "SMTP error";
};

const verifySmtp = async () => {
  if (!smtpConfigured()) {
    throw new Error("SMTP is not configured (set SMTP_HOST, SMTP_USER, SMTP_PASS, EMAIL_FROM)");
  }
  return getTransporter().verify();
};

// Runs once at startup so a bad SMTP setup shows up in the Render logs immediately, never blocks boot.
const verifySmtpOnStartup = async () => {
  if (!smtpConfigured()) return;
  const { host, port, secure } = getSmtpSettings();
  try {
    await verifySmtp();
    logger.info({ host, port, secure }, "SMTP transporter verified: connection and login OK");
  } catch (err) {
    logger.error(
      { host, port, secure, code: err.code, responseCode: err.responseCode, hint: describeSmtpError(err) },
      "SMTP transporter verification failed; verification emails will not be delivered"
    );
  }
};

/**
 * Centralized email sender using SMTP (Nodemailer), any provider.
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
      logger.error({ to: recipients }, "Email delivery skipped: SMTP credentials missing in production");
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

    // the subject is not logged: OTP emails carry the code in it
    logger.info({ messageId: info.messageId, to: recipients }, "Email sent via SMTP");
    return { success: true, messageId: info.messageId || null, provider: "smtp" };
  } catch (err) {
    const { host, port } = getSmtpSettings();
    logger.error(
      { host, port, from: sender, code: err.code, command: err.command, responseCode: err.responseCode, hint: describeSmtpError(err), err: err.message },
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
  verifySmtpOnStartup,
};