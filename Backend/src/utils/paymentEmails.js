const esc = (s) =>
  String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const layout = (title, bodyHtml) => `
  <div style="font-family:'Segoe UI',Arial,sans-serif;background:#0a0a12;color:#f1f0ff;padding:28px 16px;">
    <div style="max-width:560px;margin:0 auto;background:#12121f;border:1px solid rgba(129,140,248,0.22);border-radius:16px;padding:28px;">
      <div style="font-size:20px;font-weight:800;color:#a5b4fc;margin-bottom:6px;">EduVerse LMS</div>
      <h2 style="margin:0 0 16px;font-size:19px;color:#ffffff;">${esc(title)}</h2>
      <div style="font-size:14px;line-height:1.65;color:#d6d4ec;">${bodyHtml}</div>
      <hr style="border:none;border-top:1px solid rgba(255,255,255,0.08);margin:24px 0 14px;" />
      <div style="font-size:12px;color:#8b87a8;">This is an automated notification from EduVerse LMS.</div>
    </div>
  </div>
`;

exports.buildPaymentReceivedEmail = ({ studentName, courseTitle, amount, paymentId, orderId }) => {
  const subject = `Payment received for ${courseTitle} — Awaiting Admin Approval`;
  const text = [
    `Hi ${studentName},`,
    "",
    `We have received and verified your payment of ₹${amount} for "${courseTitle}".`,
    paymentId ? `Payment ID: ${paymentId}` : "",
    orderId ? `Order ID: ${orderId}` : "",
    "",
    "Enrollment Status: PENDING_ADMIN_APPROVAL",
    "Your enrollment is currently awaiting admin approval. You will receive another email as soon as your course access is granted.",
    "",
    "EduVerse Team",
  ].filter(Boolean).join("\n");

  const html = layout(
    "Payment Received — Pending Admin Approval",
    `<p>Hi <strong>${esc(studentName)}</strong>,</p>
     <p>Thank you for your payment of <strong>₹${esc(amount)}</strong> for <strong>${esc(courseTitle)}</strong>.</p>
     <p style="background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.3);padding:10px 14px;border-radius:10px;color:#fcd34d;">
       <strong>Status:</strong> Payment Verified · Pending Admin Approval
     </p>
     ${paymentId ? `<p style="margin:6px 0;color:#a5b4fc;">Payment ID: ${esc(paymentId)}</p>` : ""}
     ${orderId ? `<p style="margin:6px 0;color:#a5b4fc;">Order ID: ${esc(orderId)}</p>` : ""}
     <p>You will receive a confirmation email as soon as an administrator approves your enrollment.</p>`
  );

  return { subject, text, html };
};

exports.buildEnrollmentApprovedEmail = ({ studentName, courseTitle, dashboardUrl }) => {
  const subject = `Enrollment Approved: ${courseTitle} — EduVerse`;
  const text = [
    `Hi ${studentName},`,
    "",
    `Great news! Your payment has been verified and your enrollment for "${courseTitle}" is now APPROVED.`,
    "",
    "Payment Status: PAYMENT_VERIFIED",
    "Enrollment Status: APPROVED",
    "",
    `Access your Student Dashboard: ${dashboardUrl}`,
    "",
    "Happy learning!",
    "EduVerse Team",
  ].join("\n");

  const html = layout(
    "Enrollment Approved — Course Access Granted",
    `<p>Hi <strong>${esc(studentName)}</strong>,</p>
     <p>Your payment is verified and your enrollment for <strong>${esc(courseTitle)}</strong> has been <strong>approved</strong>.</p>
     <p style="background:rgba(34,197,94,0.12);border:1px solid rgba(34,197,94,0.3);padding:10px 14px;border-radius:10px;color:#86efac;">
       <strong>Payment Status:</strong> Verified &nbsp;|&nbsp; <strong>Enrollment:</strong> Approved
     </p>
     <div style="margin:20px 0;">
       <a href="${esc(dashboardUrl)}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#ffffff;text-decoration:none;font-weight:700;">
         Go to Student Dashboard →
       </a>
     </div>`
  );

  return { subject, text, html };
};

exports.buildEnrollmentRejectedEmail = ({ studentName, courseTitle, reason, supportUrl }) => {
  const subject = `Enrollment Update: ${courseTitle} — EduVerse`;
  const text = [
    `Hi ${studentName},`,
    "",
    `Unfortunately, your enrollment request for "${courseTitle}" was rejected by the administrator.`,
    reason ? `Reason: ${reason}` : "",
    "",
    `If you believe this is a mistake or need assistance with a refund, please contact support: ${supportUrl}`,
    "",
    "EduVerse Team",
  ].filter(Boolean).join("\n");

  const html = layout(
    "Enrollment Request Rejected",
    `<p>Hi <strong>${esc(studentName)}</strong>,</p>
     <p>Your enrollment request for <strong>${esc(courseTitle)}</strong> was not approved.</p>
     ${reason ? `<p style="background:rgba(239,68,68,0.12);border:1px solid rgba(239,68,68,0.3);padding:10px 14px;border-radius:10px;color:#fca5a5;"><strong>Reason:</strong> ${esc(reason)}</p>` : ""}
     <p>If you need help or a refund review, please visit <a href="${esc(supportUrl)}" style="color:#a5b4fc;">Student Support</a>.</p>`
  );

  return { subject, text, html };
};
