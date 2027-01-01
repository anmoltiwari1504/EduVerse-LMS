import { useEffect, useState } from "react";
import { fileUrl, readStoredUser, setStoredUser, USER_UPDATED_EVENT } from "../../utils/session";
import { NavLink, Outlet, Link } from "react-router-dom";
import API from "../../services/api";
import { T, Avatar } from "./ui";
import NotificationBell from "../../components/NotificationBell";

const NAV = [
  { to: "/student", label: "Dashboard", icon: "🏠", end: true },
  { to: "/student/courses", label: "My Courses", icon: "📚" },
  { to: "/student/ai-tutor", label: "AI Tutor", icon: "🤖" },
  { to: "/student/ai-study", label: "AI Study Tools", icon: "✨" },
  { to: "/student/smartbook", label: "SmartBook", icon: "📓" },
  { to: "/student/assignments", label: "Assignments", icon: "📝" },
  { to: "/student/exams", label: "Exams", icon: "🧪" },
  { to: "/student/certificates", label: "Certificates", icon: "🏅" },
  { to: "/student/refunds", label: "Refunds", icon: "↩️" },
  { to: "/student/support", label: "Support", icon: "🎧" },
  { to: "/student/profile", label: "Profile", icon: "👤" },
];

export default function StudentLayout() {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState(readStoredUser);
  useEffect(() => {
    const sync = () => setUser(readStoredUser());
    window.addEventListener(USER_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);

    if (localStorage.getItem("token")) {
      API.get("/auth/me")
        .then((res) => {
          if (res.data?.visiter) setStoredUser(res.data.visiter);
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener(USER_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const studentName = user.firstname ? `${user.firstname} ${user.lastname || ""}`.trim() : "Student";
  const studentEmail = user.usermail || "student@eduverse.com";

  return (
    <div className="rs-student" style={{ minHeight: "100vh", background: T.bg, color: T.text, fontFamily: "'DM Sans', sans-serif" }}>
      <style>{`
        .adm-side { position: fixed; top: 0; bottom: 0; left: 0; width: 250px; z-index: 200; transition: transform .3s; }
        .adm-main { margin-left: 250px; }
        .adm-burger { display: none !important; }
        .adm-overlay { display: none; }
        .adm-grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; }
        .adm-grid-2 { display: grid; grid-template-columns: 2fr 1fr; gap: 1rem; }
        .adm-grid-eq { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
        .adm-grid-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 1rem; }
        .adm-link:hover { background: var(--surface-subtle); color: ${T.text} !important; }
        .adm-row:hover { background: var(--surface-subtle); }
        .adm-btn:hover { opacity: .92; transform: translateY(-1px); }
        .adm-btn-primary:hover { box-shadow: var(--shadow-primary); }
        .adm-btn-ghost:hover { border-color: var(--primary) !important; color: var(--primary) !important; opacity: 1; }
        .adm-input:focus { border-color: var(--primary) !important; box-shadow: 0 0 0 3px var(--primary-soft); }
        .adm-input::placeholder { color: ${T.muted}; }
        ::-webkit-scrollbar-track { background: var(--surface-subtle); }
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-thumb { background: rgba(15,23,42,.18); border-radius: 4px; }
        ::-webkit-scrollbar-thumb:hover { background: rgba(15,23,42,.3); }
        .adm-scroll::-webkit-scrollbar { height: 6px; width: 6px; }
        .adm-scroll::-webkit-scrollbar-thumb { background: rgba(15,23,42,.18); border-radius: 6px; }
        @media (max-width: 1100px) { .adm-grid-4 { grid-template-columns: repeat(2, 1fr); } .adm-grid-2 { grid-template-columns: 1fr; } }
        @media (max-width: 900px) {
          .adm-side { transform: translateX(-100%); }
          .adm-side.open { transform: translateX(0); }
          .adm-main { margin-left: 0; }
          .adm-burger { display: flex !important; }
          .adm-overlay.open { display: block; position: fixed; inset: 0; background: rgba(15,23,42,.45); z-index: 150; }
          .adm-grid-eq { grid-template-columns: 1fr; }
        }
        @media (max-width: 560px) { .adm-grid-4 { grid-template-columns: 1fr; } .adm-hide-sm { display: none !important; } }
      `}</style>

      <div className={`adm-overlay ${open ? "open" : ""}`} onClick={() => setOpen(false)} />

      {/* Sidebar */}
      <aside className={`adm-side ${open ? "open" : ""}`} style={{
        background: "var(--surface)", borderRight: `1px solid ${T.border}`,
        display: "flex", flexDirection: "column", padding: "1.4rem 1rem",
        height: "100dvh", maxHeight: "100vh", overflowY: "auto", overscrollBehavior: "contain",
      }}>
        <Link to="/" style={{ textDecoration: "none", padding: "0 0.6rem", marginBottom: "1.6rem", flexShrink: 0 }}>
          <div style={{ fontSize: "1.5rem", fontWeight: 900, background: T.gradText, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", width: "fit-content" }}>
            EduVerse
          </div>
          <div style={{ fontSize: "0.68rem", color: T.muted, letterSpacing: "0.14em", textTransform: "uppercase", marginTop: 2 }}>Student Portal</div>
        </Link>

        <nav className="adm-scroll" style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1, minHeight: 0, overflowY: "auto", paddingRight: 4, marginBottom: "0.75rem" }}>
          <div style={{ fontSize: "0.68rem", color: T.muted, textTransform: "uppercase", letterSpacing: "0.1em", padding: "0 0.8rem", marginBottom: 6 }}>Menu</div>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setOpen(false)} className="adm-link"
              style={({ isActive }) => ({
                display: "flex", alignItems: "center", gap: 12, padding: "0.65rem 0.8rem", borderRadius: 10,
                textDecoration: "none", fontSize: "0.9rem", fontWeight: isActive ? 600 : 500, transition: "all .2s",
                flexShrink: 0,
                color: isActive ? "var(--primary)" : T.muted,
                background: isActive ? "var(--primary-soft)" : "transparent",
                border: `1px solid ${isActive ? T.borderHi : "transparent"}`,
              })}>
              <span style={{ fontSize: "1.05rem" }}>{n.icon}</span>{n.label}
            </NavLink>
          ))}
        </nav>

        <Link to="/" className="adm-link" style={{
          display: "flex", alignItems: "center", gap: 12, padding: "0.65rem 0.8rem", borderRadius: 10,
          textDecoration: "none", color: T.muted, fontSize: "0.9rem", border: `1px solid ${T.border}`,
          flexShrink: 0,
        }}>
          <span>↩</span> Back to site
        </Link>
      </aside>

      {/* Main */}
      <div className="adm-main" style={{ position: "relative", zIndex: 1 }}>
        <header className="rs-st-header" style={{
          position: "sticky", top: 0, zIndex: 100, display: "flex", alignItems: "center", gap: "1rem",
          padding: "0.9rem 1.8rem", background: "var(--surface)",
          borderBottom: `1px solid ${T.border}`,
        }}>
          <div className="adm-burger" onClick={() => setOpen(true)} style={{ flexDirection: "column", gap: 5, cursor: "pointer", padding: 4 }}>
            {[0, 1, 2].map((i) => <span key={i} style={{ width: 22, height: 2, background: T.text, borderRadius: 2, display: "block" }} />)}
          </div>

          <div className="adm-hide-sm" style={{ position: "relative", flex: 1, maxWidth: 380 }}>
            <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: T.muted, fontSize: "0.85rem" }}>🔍</span>
            <input className="adm-input" placeholder="Search your courses…" style={{
              width: "100%", background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 10,
              color: T.text, fontFamily: "inherit", fontSize: "0.85rem", padding: "0.5rem 0.9rem 0.5rem 2.2rem", outline: "none",
            }} />
          </div>

          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "1rem" }}>
            <NotificationBell />
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Avatar name={studentName} size={38} src={user.avatar ? fileUrl(user.avatar) : undefined} />
              <div className="adm-hide-sm" style={{ lineHeight: 1.25 }}>
                <div style={{ fontSize: "0.85rem", fontWeight: 600 }}>{studentName}</div>
                <div style={{ fontSize: "0.72rem", color: T.muted }}>{studentEmail}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="rs-st-main" style={{ padding: "1.8rem" }}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
