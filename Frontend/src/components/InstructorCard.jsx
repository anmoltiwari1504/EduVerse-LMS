import { fileUrl } from "../utils/session";

const SOCIAL = [
  ["website", "Website"],
  ["linkedin", "LinkedIn"],
  ["github", "GitHub"],
  ["youtube", "YouTube"],
  ["twitter", "X / Twitter"],
];

// Instructor information shown on course pages. Expects the public shape from the API:
// { name, avatar, expertise, bio, socialLinks }. Renders nothing when there is no instructor.
export default function InstructorCard({ instructor }) {
  if (!instructor || !instructor.name) return null;
  const links = SOCIAL.filter(([key]) => /^https?:\/\//i.test(instructor.socialLinks?.[key] || ""));
  return (
    <div style={{ background: "rgba(255,255,255,0.035)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16, padding: "1.25rem", display: "flex", gap: "1rem", alignItems: "flex-start", flexWrap: "wrap" }}>
      <div style={{ width: 64, height: 64, borderRadius: "50%", overflow: "hidden", flexShrink: 0, background: "linear-gradient(135deg,#4f46e5,#7c3aed)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 700, fontSize: "1.2rem" }}>
        {instructor.avatar ? <img src={fileUrl(instructor.avatar)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : instructor.name.charAt(0).toUpperCase()}
      </div>
      <div style={{ minWidth: 0, flex: "1 1 220px" }}>
        <div style={{ fontSize: "0.75rem", color: "#818cf8", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em" }}>Instructor</div>
        <div style={{ fontWeight: 700, fontSize: "1.05rem", marginTop: 2 }}>{instructor.name}</div>
        {instructor.expertise && <div style={{ color: "#c4c1da", fontSize: "0.85rem", marginTop: 2 }}>{instructor.expertise}</div>}
        {instructor.bio && <p style={{ color: "#8b87a8", fontSize: "0.88rem", lineHeight: 1.6, marginTop: 8, whiteSpace: "pre-wrap" }}>{instructor.bio}</p>}
        {links.length > 0 && (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8 }}>
            {links.map(([key, label]) => (
              <a key={key} href={instructor.socialLinks[key]} target="_blank" rel="noopener noreferrer" style={{ color: "#a5b4fc", fontSize: "0.82rem", textDecoration: "none" }}>{label} ↗</a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
