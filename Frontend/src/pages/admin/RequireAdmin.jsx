import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { checkAdminSession } from "../../services/adminAuthService";
import { T } from "./ui";

// Wrap any admin page with this. Anyone without a valid admin session is sent to /admin/login.
// (The API enforces the same rule on the server, this guard only decides what the browser shows.)
export default function RequireAdmin({ children }) {
  const location = useLocation();
  const [state, setState] = useState("checking"); // checking | allowed | denied

  useEffect(() => {
    let alive = true;
    checkAdminSession().then((ok) => alive && setState(ok ? "allowed" : "denied"));
    return () => {
      alive = false;
    };
  }, []);

  if (state === "checking") {
    return (
      <div style={{ minHeight: "100vh", background: T.bg, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 14, fontFamily: "'DM Sans', sans-serif" }}>
        <style>{`@keyframes ra-spin { to { transform: rotate(360deg); } }`}</style>
        <div role="status" aria-label="Checking session" style={{ width: 34, height: 34, borderRadius: "50%", border: "3px solid rgba(255,255,255,0.1)", borderTopColor: T.accent, animation: "ra-spin .8s linear infinite" }} />
        <span style={{ color: T.muted, fontSize: "0.85rem" }}>Checking your session…</span>
      </div>
    );
  }

  if (state === "denied") {
    return <Navigate to="/anmol/login" replace state={{ from: location }} />;
  }

  return children;
}