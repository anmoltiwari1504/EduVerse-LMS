import InfoPage, { InfoCard } from "../../components/InfoPage";
import { courseData } from "../../data/courseData";

// Group the published course catalogue by instructor.
const instructors = Object.values(
  courseData.reduce((acc, course) => {
    if (!acc[course.instructor]) acc[course.instructor] = { name: course.instructor, courses: [] };
    acc[course.instructor].courses.push(course);
    return acc;
  }, {})
);

export default function Instructors() {
  return (
    <InfoPage
      eyebrow="Our Instructors"
      title="Learn from people who build"
      intro="Every EduVerse course is taught by an instructor who works in the field. Here are the instructors teaching in our current catalogue."
    >
      <div className="rs-auto-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))", gap: "1.5rem", marginBottom: "3rem" }}>
        {instructors.map((ins) => (
          <InfoCard key={ins.name}>
            <div style={{ width: 52, height: 52, borderRadius: "50%", background: "linear-gradient(135deg,#4f46e5,#7c3aed)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, color: "#fff", marginBottom: "1rem" }}>
              {ins.name.split(" ").filter((p) => /^[A-Za-z]/.test(p)).map((p) => p[0]).slice(0, 2).join("")}
            </div>
            <h3 style={{ fontSize: "1.05rem", marginBottom: "0.75rem" }}>{ins.name}</h3>
            <ul style={{ listStyle: "none", color: "#8b87a8", fontSize: "0.9rem", lineHeight: 1.8 }}>
              {ins.courses.map((c) => (
                <li key={c.slug}>• {c.title}</li>
              ))}
            </ul>
          </InfoCard>
        ))}
      </div>

      <InfoCard>
        <h2 style={{ fontSize: "1.25rem", marginBottom: "0.5rem" }}>Want to teach on EduVerse?</h2>
        <p style={{ color: "#8b87a8", lineHeight: 1.7 }}>
          Register with the instructor role. Your account is reviewed by our team and you can sign in once it is approved.
        </p>
      </InfoCard>
    </InfoPage>
  );
}
