const ContactMessage = require("../models/contactMessage.model");
const { sendEmail } = require("../utils/mailer");
const logger = require("../utils/logger");

const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const buildAdminContactEmail = ({ fullName, email, phone, subject, message, submittedAt }) => {
  const safeName = escapeHtml(fullName);
  const safeEmail = escapeHtml(email);
  const safePhone = escapeHtml(phone);
  const safeSubject = escapeHtml(subject);
  const safeMessage = escapeHtml(message).replace(/\n/g, "<br/>");

  const html = `
  <div style="font-family: 'Segoe UI', Arial, sans-serif; background:#F6F8F7; padding:32px 16px; color:#0B1F2A;">
    <div style="max-width:600px; margin:0 auto; background:#FFFFFF; border:1px solid #E3E9E7; border-radius:16px; overflow:hidden; box-shadow:0 8px 24px rgba(11,31,42,0.06);">
      <div style="background:linear-gradient(135deg,#0F766E 0%,#14B8A6 100%); padding:24px 28px; color:#FFFFFF;">
        <div style="font-size:12px; text-transform:uppercase; letter-spacing:0.14em; opacity:0.9; font-weight:700;">EduVerse LMS</div>
        <h1 style="margin:6px 0 0; font-size:22px; font-weight:800;">New Contact Inquiry</h1>
      </div>
      <div style="padding:28px;">
        <table style="width:100%; border-collapse:collapse; margin-bottom:20px; font-size:14px;">
          <tr>
            <td style="padding:8px 0; color:#5B6B78; width:130px; font-weight:600;">Full Name</td>
            <td style="padding:8px 0; color:#0B1F2A; font-weight:700;">${safeName}</td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#5B6B78; font-weight:600;">Email</td>
            <td style="padding:8px 0;"><a href="mailto:${safeEmail}" style="color:#0F766E; text-decoration:none; font-weight:600;">${safeEmail}</a></td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#5B6B78; font-weight:600;">Phone</td>
            <td style="padding:8px 0; color:#0B1F2A; font-weight:600;">${safePhone}</td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#5B6B78; font-weight:600;">Subject</td>
            <td style="padding:8px 0; color:#0B1F2A; font-weight:600;">${safeSubject}</td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#5B6B78; font-weight:600;">Received</td>
            <td style="padding:8px 0; color:#5B6B78;">${escapeHtml(submittedAt)}</td>
          </tr>
        </table>
        <div style="background:#F6F8F7; border:1px solid #E3E9E7; border-left:4px solid #0F766E; border-radius:10px; padding:16px 18px;">
          <div style="font-size:12px; text-transform:uppercase; letter-spacing:0.08em; color:#5B6B78; font-weight:700; margin-bottom:8px;">Message</div>
          <div style="font-size:14px; line-height:1.65; color:#0B1F2A;">${safeMessage}</div>
        </div>
      </div>
      <div style="padding:16px 28px; background:#F6F8F7; border-top:1px solid #E3E9E7; font-size:12px; color:#5B6B78;">
        Sent from the EduVerse LMS Contact Form.
      </div>
    </div>
  </div>`;

  const text = [
    "New EduVerse Contact Inquiry",
    `Name: ${fullName}`,
    `Email: ${email}`,
    `Phone: ${phone}`,
    `Subject: ${subject}`,
    `Received: ${submittedAt}`,
    "",
    "Message:",
    message,
  ].join("\n");

  return { html, text };
};

const submitContactMessage = async (req, res, next) => {
  try {
    const { fullName, email, phone, subject, message } = req.body;

    const record = await ContactMessage.create({
      fullName,
      email,
      phone,
      subject,
      message,
      emailSent: false,
      ipAddress: req.ip || "",
    });

    const recipient = (
      process.env.ADMIN_EMAIL ||
      process.env.ADMIN_OTP_EMAIL ||
      process.env.SMTP_USER ||
      ""
    ).trim();

    let emailSent = false;

    if (recipient) {
      try {
        const submittedAt = new Date(record.createdAt).toLocaleString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
        const { html, text } = buildAdminContactEmail({
          fullName,
          email,
          phone,
          subject,
          message,
          submittedAt,
        });
        await sendEmail({
          to: recipient,
          subject: `[EduVerse Contact] ${subject}`,
          html,
          text,
        });
        emailSent = true;
        record.emailSent = true;
        await record.save();
      } catch (mailErr) {
        logger.error(
          { contactId: String(record._id), code: mailErr?.code },
          "Contact message saved, but admin notification email failed"
        );
      }
    } else {
      logger.warn(
        { contactId: String(record._id) },
        "Contact message saved, but ADMIN_EMAIL is not configured"
      );
    }

    return res.status(201).json({
      success: true,
      emailSent,
      id: String(record._id),
      message: emailSent
        ? "Thank you! Your message has been sent. We will get back to you soon."
        : "Your message has been received and saved. Our team will review it shortly.",
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = { submitContactMessage };
