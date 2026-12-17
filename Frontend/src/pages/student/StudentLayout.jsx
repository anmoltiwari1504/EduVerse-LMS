import { useEffect, useState } from "react";
import { fileUrl, readStoredUser, setStoredUser, USER_UPDATED_EVENT } from "../../utils/session";
import { NavLink, Outlet, Link } from "react-router-dom";
import API from "../../services/api";
import { T, Avatar } from "./ui";
import NotificationBell from "../../components/NotificationBell";

const NAV = [
  { to: "/student", label: "Dashboard", icon: "🏠", end: true },
  { to: "/student/courses", label: "My Courses", icon: "📚" },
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
        .adm-link:hover { background: rgba(255,255,255,0.05); color: ${T.text} !important; }
        .adm-row:hover { background: rgba(255,255,255,0.03); }
        .adm-btn:hover { opacity: .9; transform: translateY(-1px); }
        .adm-btn-primary:hover { box-shadow: 0 4px 12px rgba(99,102,241,0.35); }
        .adm-btn-ghost:hover { border-color: rgba(129,140,248,.5) !important; color: ${T.text} !important; opacity: 1; }
        .adm-input:focus { border-color: rgba(129,140,248,.6) !important; box-shadow: 0 0 0 3px rgba(129,140,248,.12); }
        .adm-input::placeholder { color: ${T.muted}; }
        ::-webkit-scrollbar-track { background: rgba(255,255,255,0.02); }
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,.12); border-radius: 4px; }
        ::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,.25); }
        .adm-scroll::-webkit-scrollbar { height: 6px; width: 6px; }
        .adm-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,.12); border-radius: 6px; }
        @media (max-width: 1100px) { .adm-grid-4 { grid-template-columns: repeat(2, 1fr); } .adm-grid-2 { grid-template-columns: 1fr; } }
        @media (max-width: 900px) {
          .adm-side { transform: translateX(-100%); }
          .adm-side.open { transform: translateX(0); }
          .adm-main { margin-left: 0; }
          .adm-burger { display: flex !important; }
          .adm-overlay.open { display: block; position: fixed; inset: 0; background: rgba(10,10,18,.7); z-index: 150; }
          .adm-grid-eq { grid-template-columns: 1fr; }
        }
        @media (max-width: 560px) { .adm-grid-4 { grid-template-columns: 1fr; } .adm-hide-sm { display: none !important; } }
      `}</style>

      {/* ambient glow orbs — same as site Hero */}
      <div style={{ position: "fixed", inset: 0, pointerEvents: "none", overflow: "hidden", zIndex: 0 }}>
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 80% 50% at 60% 0%,rgba(79,70,229,0.13) 0%,transparent 60%),radial-gradient(ellipse 40% 40% at 90% 90%,rgba(124,58,237,0.09) 0%,transparent 60%)" }} />
        <div style={{ position: "absolute", width: 360, height: 360, top: "-8%", right: "8%", borderRadius: "50%", background: "rgba(79,70,229,0.10)", filter: "blur(80px)", animation: "float 8s ease-in-out infinite" }} />
        <div style={{ position: "absolute", width: 260, height: 260, bottom: "8%", left: "30%", borderRadius: "50%", background: "rgba(192,132,252,0.07)", filter: "blur(80px)", animation: "float 8s ease-in-out infinite", animationDelay: "3s" }} />
      </div>

      <div className={`adm-overlay ${open ? "open" : ""}`} onClick={() => setOpen(false)} />

      {/* Sidebar */}
      <aside className={`adm-side ${open ? "open" : ""}`} style={{
        background: "rgba(14,14,24,0.98)", borderRight: `1px solid ${T.border}`,
        display: "flex", flexDirection: "column", padding: "1.4rem 1rem",
      }}>
        <Link to="/" style={{ textDecoration: "none", padding: "0 0.6rem", marginBottom: "2rem" }}>
          <div style={{ fontSize: "1.5rem", fontWeight: 900, background: T.gradText, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", width: "fit-content" }}>
            EduVerse
          </div>
          <div style={{ fontSize: "0.68rem", color: T.muted, letterSpacing: "0.14em", textTransform: "uppercase", marginTop: 2 }}>Student Portal</div>
        </Link>

        <nav style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
          <div style={{ fontSize: "0.68rem", color: T.muted, textTransform: "uppercase", letterSpacing: "0.1em", padding: "0 0.8rem", marginBottom: 6 }}>Menu</div>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setOpen(false)} className="adm-link"
              style={({ isActive }) => ({
                display: "flex", alignItems: "center", gap: 12, padding: "0.65rem 0.8rem", borderRadius: 10,
                textDecoration: "none", fontSize: "0.9rem", fontWeight: 500, transition: "all .2s",
                color: isActive ? "#fff" : T.muted,
                background: isActive ? "linear-gradient(135deg,rgba(79,70,229,0.35),rgba(124,58,237,0.25))" : "transparent",
                border: `1px solid ${isActive ? T.borderHi : "transparent"}`,
              })}>
              <span style={{ fontSize: "1.05rem" }}>{n.icon}</span>{n.label}
            </NavLink>
          ))}
        </nav>

        <Link to="/" className="adm-link" style={{
          display: "flex", alignItems: "center", gap: 12, padding: "0.65rem 0.8rem", borderRadius: 10,
          textDecoration: "none", color: T.muted, fontSize: "0.9rem", border: `1px solid ${T.border}`,
        }}>
          <span>↩</span> Back to site
        </Link>
      </aside>

      {/* Main */}
      <div className="adm-main" style={{ position: "relative", zIndex: 1 }}>
        <header className="rs-st-header" style={{
          position: "sticky", top: 0, zIndex: 100, display: "flex", alignItems: "center", gap: "1rem",
          padding: "0.9rem 1.8rem", background: "rgba(10,10,18,0.85)", backdropFilter: "blur(20px)",
          borderBottom: `1px solid ${T.border}`,
        }}>
          <div className="adm-burger" onClick={() => setOpen(true)} style={{ flexDirection: "column", gap: 5, cursor: "pointer", padding: 4 }}>
            {[0, 1, 2].map((i) => <span key={i} style={{ width: 22, height: 2, background: T.muted, borderRadius: 2, display: "block" }} />)}
          </div>

          <div className="adm-hide-sm" style={{ position: "relative", flex: 1, maxWidth: 380 }}>
            <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: T.muted, fontSize: "0.85rem" }}>🔍</span>
            <input className="adm-input" placeholder="Search your courses…" style={{
              width: "100%", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 8,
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
