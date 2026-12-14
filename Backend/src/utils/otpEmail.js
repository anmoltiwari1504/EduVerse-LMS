const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Builds the verification email (HTML + plain text)
module.exports = ({ code, ttlMinutes, adminName, loginEmail, ip, userAgent, when }) => {
  const subject = `${code} is your EduVerse admin verification code`;
  const time = when.toUTCString();

  const text = [
    `Hi ${adminName},`,
    "",
    `Your EduVerse admin verification code is: ${code}`,
    `It expires in ${ttlMinutes} minutes and can be used only once.`,
    "",
    "Sign-in request",
    `  Account : ${loginEmail}`,
    `  IP      : ${ip || "unknown"}`,
    `  Device  : ${userAgent || "unknown"}`,
    `  Time    : ${time}`,
    "",
    "If this was not you, do not share this code. Someone may know your admin email,",
    "so consider changing your password.",
    "",
    "EduVerse Security",
  ].join("\n");

  const html = `<!doctype html>
<html><body style="margin:0;padding:0;background:#f4f4fb;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4fb;padding:32px 12px;">
<tr><td align="center">
  <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7f5;">
    <tr><td style="background:#4f46e5;padding:22px 28px;color:#ffffff;font-size:20px;font-weight:800;letter-spacing:.3px;">EduVerse <span style="font-weight:500;font-size:13px;opacity:.85;">&nbsp;Admin security</span></td></tr>
    <tr><td style="padding:28px;">
      <p style="margin:0 0 6px;font-size:15px;color:#1f2040;">Hi ${esc(adminName)},</p>
      <p style="margin:0 0 20px;font-size:15px;color:#4a4d6a;line-height:1.55;">Use this code to continue signing in to the admin panel.</p>
      <div style="text-align:center;margin:0 0 20px;">
        <span style="display:inline-block;font-family:Consolas,Menlo,monospace;font-size:34px;font-weight:700;letter-spacing:10px;color:#4f46e5;background:#f0efff;border:1px solid #dcdafc;border-radius:12px;padding:14px 22px 14px 32px;">${esc(code)}</span>
      </div>
      <p style="margin:0 0 22px;font-size:13px;color:#6b6e8d;text-align:center;">Expires in <b>${ttlMinutes} minutes</b> &middot; works once</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fafafe;border:1px solid #ececf8;border-radius:10px;font-size:13px;color:#4a4d6a;">
        <tr><td style="padding:12px 16px;line-height:1.7;">
          <b>Account:</b> ${esc(loginEmail)}<br>
          <b>IP address:</b> ${esc(ip || "unknown")}<br>
          <b>Device:</b> ${esc((userAgent || "unknown").slice(0, 120))}<br>
          <b>Time:</b> ${esc(time)}
        </td></tr>
      </table>
      <p style="margin:20px 0 0;font-size:13px;color:#8a1c1c;line-height:1.55;">Didn&rsquo;t try to sign in? Never share this code. Someone knows your admin email &mdash; consider changing your password.</p>
    </td></tr>
    <tr><td style="padding:14px 28px;background:#fafafe;border-top:1px solid #ececf8;font-size:12px;color:#9a9db8;">This is an automated security message from EduVerse. Please do not reply.</td></tr>
  </table>
</td></tr></table>
</body></html>`;

  return { subject, text, html };
};
