import InfoPage from "../../components/InfoPage";

const SECTIONS = [
  {
    title: "1. Information we collect",
    body: "When you register we store your first name, last name, email address and password (hashed). Optional profile details include phone number, date of birth, college, education level, graduation course, city, expertise and avatar. We also store your course enrolments, lesson progress, study time, assignment submissions and certificates.",
  },
  {
    title: "2. Payments",
    body: "Paid courses are processed by Razorpay, our payment provider, under its own privacy policy. EduVerse receives the payment status and order details needed to grant course access.",
  },
  {
    title: "3. How we use your information",
    body: "We use your information to provide your account, deliver courses, track progress, issue certificates, send one-time codes and account emails, and keep the platform secure.",
  },
  {
    title: "4. Cookies and sessions",
    body: "EduVerse uses an httpOnly refresh cookie to keep you signed in. Your access token is short-lived and refreshed automatically. Admin sign-in uses a one-time code sent by email, which expires after a few minutes.",
  },
  {
    title: "5. Email",
    body: "Account and security emails are sent through our mail service. Admin one-time codes are sent only to the registered admin address.",
  },
  {
    title: "6. Your choices",
    body: "You can view and update most profile details from Student, then Profile. To change your password, use the password section on the Profile page. For other requests about your data, contact us from the Contact Us page.",
  },
  {
    title: "7. Changes to this policy",
    body: "We may update this policy as the platform changes. The date at the top of this page shows when it was last revised.",
  },
];

export default function PrivacyPolicy() {
  return (
    <InfoPage
      eyebrow="Legal"
      title="Privacy Policy"
      intro="This policy explains what information EduVerse collects, how we use it, and the choices you have. Last updated December 2026."
    >
      <div style={{ display: "grid", gap: "1.5rem" }}>
        {SECTIONS.map((s) => (
          <div key={s.title}>
            <h2 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>{s.title}</h2>
            <p style={{ color: "#8b87a8", lineHeight: 1.8 }}>{s.body}</p>
          </div>
        ))}
      </div>
    </InfoPage>
  );
}
