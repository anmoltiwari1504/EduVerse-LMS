import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, Link, useNavigate } from "react-router-dom";
import { T, Avatar } from "./ui";
import { adminLogout, adminLogoutBeacon, getStoredAdmin } from "../../services/adminAuthService";
import { USER_UPDATED_EVENT, fileUrl } from "../../utils/session";
import NotificationBell from "../../components/NotificationBell";

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

const NAV = [
  { to: "/anmol", label: "Dashboard", icon: "📊", end: true },
  { to: "/anmol/users", label: "Users", icon: "👥" },
  { to: "/anmol/instructors", label: "Instructors", icon: "🧑‍🏫" },
  { to: "/anmol/courses", label: "Courses", icon: "📚" },
  { to: "/anmol/payment-requests", label: "Payment Requests", icon: "💳" },
  { to: "/anmol/enrollments", label: "Enrollments", icon: "🧾" },
  { to: "/anmol/course-review", label: "Course review", icon: "🛡️" },
  { to: "/anmol/review-queue", label: "Review queue", icon: "🗂️" },
  { to: "/anmol/coupons", label: "Coupons", icon: "🏷️" },
  { to: "/anmol/refunds", label: "Refunds", icon: "↩️" },
  { to: "/anmol/support", label: "Support", icon: "🎧" },
  { to: "/anmol/announcements", label: "Announcements", icon: "📢" },
  { to: "/anmol/revenue", label: "Revenue", icon: "💹" },
  { to: "/anmol/reports", label: "Reports", icon: "📈" },
  { to: "/anmol/audit-logs", label: "Audit logs", icon: "🧾" },
  { to: "/anmol/notes", label: "My Notepad", icon: "📝" },
  { to: "/anmol/settings", label: "Profile & Settings", icon: "⚙️" },
];

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const [admin, setAdmin] = useState(getStoredAdmin);
  const adminName = admin ? `${admin.firstname || ""} ${admin.lastname || ""}`.trim() || "Admin" : "Admin";

  useEffect(() => {
    const sync = () => setAdmin(getStoredAdmin());
    window.addEventListener(USER_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(USER_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const signOut = useCallback(async () => {
    try {
      const ch = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("eduverse_admin_tabs") : null;
      ch?.postMessage({ type: "LOGOUT" });
      ch?.close();
    } catch {
      // ignore
    }
    await adminLogout();
    navigate("/anmol/login", { replace: true });
  }, [navigate]);

  // Automatic admin logout on tab/window close (when last admin tab closes), multi-tab sync, and inactivity timeout
  useEffect(() => {
    const TAB_COUNT_KEY = "eduverse_admin_tab_count";
    const tabId = Math.random().toString(36).slice(2);
    const ch = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("eduverse_admin_tabs") : null;

    const bumpTabs = (delta) => {
      const current = Math.max(0, Number(localStorage.getItem(TAB_COUNT_KEY) || "0"));
      const next = Math.max(0, current + delta);
      localStorage.setItem(TAB_COUNT_KEY, String(next));
      return next;
    };
    bumpTabs(1);

    let lastActive = Date.now();
    const touch = () => {
      lastActive = Date.now();
      localStorage.setItem("eduverse_admin_last_active", String(lastActive));
    };
    touch();

    const events = ["mousemove", "keydown", "click", "scroll"];
    events.forEach((ev) => window.addEventListener(ev, touch, { passive: true }));

    const idleTimer = setInterval(() => {
      if (Date.now() - lastActive >= INACTIVITY_TIMEOUT_MS) {
        signOut();
      }
    }, 30000);

    const onStorage = (e) => {
      if (e.key === "token" && !e.newValue) {
        navigate("/anmol/login", { replace: true });
      }
    };
    window.addEventListener("storage", onStorage);

    if (ch) {
      ch.onmessage = (e) => {
        if (e.data?.type === "LOGOUT" && e.data?.sender !== tabId) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          navigate("/anmol/login", { replace: true });
        }
      };
    }

    let closedHandled = false;
    const onTabClose = () => {
      if (closedHandled) return;
      closedHandled = true;
      const remaining = bumpTabs(-1);
      if (remaining <= 0) {
        adminLogoutBeacon();
      }
    };
    window.addEventListener("pagehide", onTabClose);
    window.addEventListener("beforeunload", onTabClose);

    return () => {
      clearInterval(idleTimer);
      events.forEach((ev) => window.removeEventListener(ev, touch));
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pagehide", onTabClose);
      window.removeEventListener("beforeunload", onTabClose);
      ch?.close();
      if (!closedHandled) bumpTabs(-1);
    };
  }, [navigate, signOut]);

  return (
    <div style={{ minHeight: "100vh", background: T.bg, color: T.text, fontFamily: "'DM Sans', sans-serif" }}>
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
        .adm-btn:hover { opacity: .88; transform: translateY(-1px); }
        .adm-btn-ghost:hover { border-color: rgba(129,140,248,.5) !important; color: ${T.text} !important; opacity: 1; }
        .adm-input:focus { border-color: rgba(129,140,248,.6) !important; box-shadow: 0 0 0 3px rgba(129,140,248,.12); }
        .adm-input::placeholder { color: ${T.muted}; }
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
          <div style={{ fontSize: "0.68rem", color: T.muted, letterSpacing: "0.14em", textTransform: "uppercase", marginTop: 2 }}>Admin Panel</div>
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

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <button onClick={signOut} className="adm-link" style={{
            display: "flex", alignItems: "center", gap: 12, padding: "0.65rem 0.8rem", borderRadius: 10, width: "100%",
            background: "transparent", cursor: "pointer", fontFamily: "inherit", color: "#fca5a5", fontSize: "0.9rem", border: "1px solid rgba(239,68,68,0.25)",
          }}>
            <span>⎋</span> Sign out
          </button>
          <Link to="/" className="adm-link" style={{
            display: "flex", alignItems: "center", gap: 12, padding: "0.65rem 0.8rem", borderRadius: 10,
            textDecoration: "none", color: T.muted, fontSize: "0.9rem", border: `1px solid ${T.border}`,
          }}>
            <span>↩</span> Back to site
          </Link>
        </div>
      </aside>

      {/* Main */}
      <div className="adm-main">
        <header className="adm-header" style={{
          position: "sticky", top: 0, zIndex: 100, display: "flex", alignItems: "center", gap: "1rem",
          padding: "0.9rem 1.8rem", background: "rgba(10,10,18,0.85)", backdropFilter: "blur(20px)",
          borderBottom: `1px solid ${T.border}`,
        }}>
          <div className="adm-burger" onClick={() => setOpen(true)} style={{ flexDirection: "column", gap: 5, cursor: "pointer", padding: 4 }}>
            {[0, 1, 2].map((i) => <span key={i} style={{ width: 22, height: 2, background: T.muted, borderRadius: 2, display: "block" }} />)}
          </div>

          <div className="adm-hide-sm" style={{ position: "relative", flex: 1, maxWidth: 380 }}>
            <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: T.muted, fontSize: "0.85rem" }}>🔍</span>
            <input className="adm-input" placeholder="Search users, courses…" style={{
              width: "100%", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 8,
              color: T.text, fontFamily: "inherit", fontSize: "0.85rem", padding: "0.5rem 0.9rem 0.5rem 2.2rem", outline: "none",
            }} />
          </div>

          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "1rem" }}>
            <NotificationBell />
            <Link to="/anmol/settings" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", color: "inherit" }} title="Edit Admin Profile">
              <Avatar name={adminName} size={38} src={admin?.avatar ? fileUrl(admin.avatar) : undefined} />
              <div className="adm-hide-sm" style={{ lineHeight: 1.25 }}>
                <div style={{ fontSize: "0.85rem", fontWeight: 600 }}>{adminName}</div>
                <div style={{ fontSize: "0.72rem", color: T.muted }}>{admin?.usermail || ""}</div>
              </div>
            </Link>
          </div>
        </header>

        <main className="adm-content" style={{ padding: "1.8rem" }}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}