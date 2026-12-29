import { fileUrl } from "../utils/session";

export default function InstructorCard({ instructor }) {
  if (!instructor) return null;
  const initials = (instructor.name || "I").charAt(0).toUpperCase();

  return (
    <div
      style={{
        display: "flex",
        gap: "1rem",
        alignItems: "center",
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 16,
        padding: "1.25rem",
        boxShadow: "var(--shadow-sm)",
      }}
    >
      <div
        style={{
          width: 64,
          height: 64,
          borderRadius: "50%",
          overflow: "hidden",
          flexShrink: 0,
          background: "var(--gradient-primary)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#fff",
          fontWeight: 700,
          fontSize: "1.2rem",
        }}
      >
        {instructor.avatar ? (
          <img
            src={fileUrl(instructor.avatar)}
            alt={instructor.name || "Instructor"}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          initials
        )}
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: "1.05rem", color: "var(--text)" }}>
          {instructor.name || "Instructor"}
        </div>
        {instructor.expertise && (
          <div style={{ color: "var(--primary)", fontSize: "0.84rem", fontWeight: 600, marginTop: 2 }}>
            {instructor.expertise}
          </div>
        )}
        {instructor.bio && (
          <p style={{ color: "var(--muted)", fontSize: "0.86rem", marginTop: 6, lineHeight: 1.55 }}>
            {instructor.bio}
          </p>
        )}
      </div>
    </div>
  );
}
