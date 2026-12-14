import InfoPage, { InfoCard } from "../../components/InfoPage";

const WAYS = [
  { title: "Ask in lesson Q&A", desc: "Every lesson has a Q&A area where you can ask questions and see answers from others on the same course." },
  { title: "Keep notes", desc: "Write notes while you watch a lesson. Notes are saved per course in your browser so you can revisit key points." },
  { title: "Share your work", desc: "Build the projects from each course and submit them as assignments to get feedback from instructors." },
  { title: "Teach a course", desc: "Experienced developers and designers can register as instructors and share what they know with learners." },
];

export default function Community() {
  return (
    <InfoPage
      eyebrow="Community"
      title="Learn together"
      intro="EduVerse is built around learners helping each other. Here is how you can take part."
    >
      <div className="rs-grid-2" style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "1.5rem", marginBottom: "2.5rem" }}>
        {WAYS.map((w) => (
          <InfoCard key={w.title}>
            <h3 style={{ fontSize: "1.05rem", marginBottom: "0.5rem" }}>{w.title}</h3>
            <p style={{ color: "#8b87a8", lineHeight: 1.7 }}>{w.desc}</p>
          </InfoCard>
        ))}
      </div>

      <InfoCard>
        <h2 style={{ fontSize: "1.25rem", marginBottom: "0.75rem" }}>Community guidelines</h2>
        <ul style={{ color: "#8b87a8", lineHeight: 1.9, paddingLeft: "1.25rem" }}>
          <li>Be respectful and keep feedback constructive.</li>
          <li>Do not share paid course content or account credentials.</li>
          <li>Give credit when you reuse someone else's code or ideas.</li>
          <li>Report abusive behaviour through the Contact Us page.</li>
        </ul>
      </InfoCard>
    </InfoPage>
  );
}
