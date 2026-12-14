import InfoPage, { InfoCard } from "../../components/InfoPage";

export default function Press() {
  return (
    <InfoPage
      eyebrow="Press"
      title="EduVerse in the news"
      intro="Background on EduVerse for journalists, partners and analysts."
    >
      <InfoCard style={{ marginBottom: "1.5rem" }}>
        <h2 style={{ fontSize: "1.25rem", marginBottom: "0.75rem" }}>About EduVerse</h2>
        <p style={{ color: "#8b87a8", lineHeight: 1.8 }}>
          EduVerse is an online learning platform for ambitious professionals. Courses cover web development, machine learning, UI/UX design, cloud engineering and data structures. Learners follow structured modules, submit assignments, earn completion certificates and pay for paid courses in Indian rupees through Razorpay.
        </p>
      </InfoCard>

      <InfoCard style={{ marginBottom: "1.5rem" }}>
        <h2 style={{ fontSize: "1.25rem", marginBottom: "0.75rem" }}>Platform highlights</h2>
        <ul style={{ color: "#8b87a8", lineHeight: 1.9, paddingLeft: "1.25rem" }}>
          <li>Course catalogue with levels from beginner to intermediate</li>
          <li>Lesson player with notes, progress tracking and study time</li>
          <li>Assignments with online submission and grading</li>
          <li>Certificates issued automatically when a course is completed</li>
        </ul>
      </InfoCard>

      <InfoCard>
        <h2 style={{ fontSize: "1.25rem", marginBottom: "0.75rem" }}>Media enquiries</h2>
        <p style={{ color: "#8b87a8", lineHeight: 1.7 }}>
          For interviews, quotes or image requests, send us a message from the Contact Us page and we will reply.
        </p>
      </InfoCard>
    </InfoPage>
  );
}
