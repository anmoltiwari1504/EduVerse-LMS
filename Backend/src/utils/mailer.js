const { Resend } = require("resend");
const logger = require("./logger");

const DEFAULT_FROM = "EduVerse <onboarding@resend.dev>";

let resendClient = null;
let cachedApiKey = null;

const getApiKey = () => (process.env.RESEND_API_KEY || "").trim();

const resendConfigured = () => !!getApiKey();

// Initialize Resend client once per API key
const getResendClient = () => {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  if (!resendClient || cachedApiKey !== apiKey) {
    resendClient = new Resend(apiKey);
    cachedApiKey = apiKey;
  }
  return resendClient;
};

/**
 * Centralized email sender using Resend HTTPS API.
 * - Configured (RESEND_API_KEY) -> sends via Resend HTTPS API.
 * - Missing key + NODE_ENV !== "production" -> logs message to console (local dev fallback).
 * - Missing key + NODE_ENV === "production" -> throws a safe error without leaking secrets.
 */
const sendEmail = async ({ to, subject, html, text, from }) => {
  const sender = (from || process.env.EMAIL_FROM || DEFAULT_FROM).trim();
  const recipients = Array.isArray(to) ? to : [to].filter(Boolean);

  if (!recipients.length) {
    throw new Error("Recipient email address (to) is required");
  }

  const client = getResendClient();
  if (!client) {
    if (process.env.NODE_ENV === "production") {
      logger.error({ to: recipients, subject }, "Email delivery skipped: RESEND_API_KEY is missing in production");
      throw new Error("Email service is not configured (RESEND_API_KEY is missing)");
    }
    logger.warn({ to: recipients, subject }, "[mail:dev] RESEND_API_KEY not set; logging email to console");
    console.log(
      `\n[mail:dev] RESEND_API_KEY not configured, email NOT sent.\n  From: ${sender}\n  To: ${recipients.join(", ")}\n  Subject: ${subject}\n  ${String(text || "").replace(/\n/g, "\n  ")}\n`
    );
    return { success: true, dev: true, id: null, provider: "console" };
  }

  const payload = {
    from: sender,
    to: recipients,
    subject,
    ...(html ? { html } : {}),
    ...(text ? { text } : {}),
  };
  if (!payload.html && !payload.text) {
    payload.text = subject || "";
  }

  try {
    const { data, error } = await client.emails.send(payload);
    if (error) {
      const msg = error.message || "Resend API rejected email request";
      logger.error(
        { statusCode: error.statusCode, name: error.name, to: recipients, subject, err: msg },
        "Resend email delivery failed"
      );
      throw new Error(msg);
    }

    logger.info({ emailId: data?.id, to: recipients, subject }, "Email sent via Resend");
    return { success: true, id: data?.id || null, provider: "resend" };
  } catch (err) {
    logger.error({ to: recipients, subject, err: err.message }, "Email send error");
    throw err;
  }
};

module.exports = {
  sendEmail,
  sendMail: sendEmail,
  resendConfigured,
  smtpConfigured: resendConfigured,
};
