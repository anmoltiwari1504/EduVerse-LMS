import { useEffect, useState } from "react";
import { getActiveAnnouncements } from "../services/announcementService";

// Live platform announcements for the signed-in role. Dismissing only hides the item in this browser tab.
export default function AnnouncementBanner() {
  const [items, setItems] = useState([]);
  const [dismissed, setDismissed] = useState(() => new Set());

  useEffect(() => {
    let alive = true;
    // the banner is optional: if it cannot load, the dashboard still works without it
    getActiveAnnouncements()
      .then((d) => { if (alive) setItems(d.announcements || []); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const visible = items.filter((a) => !dismissed.has(a.id));
  if (!visible.length) return null;

  return (
    <section aria-label="Announcements" style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: "1.4rem" }}>
      {visible.map((a) => (
        <div key={a.id} role="status" style={{
          display: "flex", gap: 12, alignItems: "flex-start", justifyContent: "space-between",
          padding: "0.9rem 1.1rem", borderRadius: 14, background: "var(--primary-soft)",
          border: "1px solid rgba(15, 118, 110,0.28)", color: "var(--text)",
        }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>📢 {a.title}</div>
            <div style={{ color: "var(--muted)", fontSize: "0.86rem", lineHeight: 1.55, marginTop: 4, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{a.body}</div>
          </div>
          <button
            type="button"
            aria-label={`Dismiss ${a.title}`}
            onClick={() => setDismissed((prev) => new Set(prev).add(a.id))}
            style={{ background: "transparent", border: "none", color: "var(--muted)", cursor: "pointer", fontSize: "1.1rem", lineHeight: 1, padding: 4 }}
          >✕</button>
        </div>
      ))}
    </section>
  );
}
