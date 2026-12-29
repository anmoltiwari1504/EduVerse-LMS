import InfoPage, { InfoCard } from "../../components/InfoPage";

const FAQS = [
  {
    q: "How do I create an account?",
    a: "Use Register and enter your first name, last name, email and password. Choose the student role to start learning right away.",
  },
  {
    q: "Can I teach on EduVerse?",
    a: "Yes. Register with the instructor role. Instructor accounts stay pending until an admin approves them, and you can sign in after approval.",
  },
  {
    q: "How do I enrol in a course?",
    a: "Open any course from the Courses page. Free courses enrol you immediately. Paid courses are purchased through Razorpay checkout, and access is granted once payment succeeds.",
  },
  {
    q: "Where do I find my courses and progress?",
    a: "Sign in and open Student, then My Courses. Each course shows your progress, completed lessons and the next lesson to watch.",
  },
  {
    q: "How do assignments work?",
    a: "Open Student, then Assignments. Submit written content or a file link before the deadline. You can resubmit until the assignment is graded or the deadline passes.",
  },
  {
    q: "How do I get my certificate?",
    a: "Finish the last lecture of a course and EduVerse issues the certificate automatically. You can view and download it under Student, then Certificates.",
  },
  {
    q: "How do I update my profile or password?",
    a: "Open Student, then Profile to change your details, education and city. Use the change password option on the same page to set a new password.",
  },
];

export default function HelpCenter() {
  return (
    <InfoPage
      eyebrow="Help Center"
      title="How can we help?"
      intro="Answers to the questions learners and instructors ask most. If you cannot find what you need, contact us."
    >
      <div style={{ display: "grid", gap: "1rem", marginBottom: "2.5rem" }}>
        {FAQS.map((item) => (
          <details
            key={item.q}
            style={{ borderRadius: 14, border: "1px solid var(--border)", background: "var(--surface)", padding: "1.1rem 1.25rem", boxShadow: "var(--shadow-sm)" }}
          >
            <summary style={{ cursor: "pointer", fontWeight: 600, color: "var(--text)" }}>{item.q}</summary>
            <p style={{ color: "var(--muted)", lineHeight: 1.7, marginTop: "0.75rem" }}>{item.a}</p>
          </details>
        ))}
      </div>

      <InfoCard>
        <h2 style={{ fontSize: "1.25rem", marginBottom: "0.5rem" }}>Still need help?</h2>
        <p style={{ color: "var(--muted)", lineHeight: 1.7 }}>
          Send us a message from the Contact Us page with your registered email and a short description of the issue.
        </p>
      </InfoCard>
    </InfoPage>
  );
}
