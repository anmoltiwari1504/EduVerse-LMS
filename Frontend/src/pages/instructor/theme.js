// Shared tokens and helpers for the instructor pages (kept apart from components for fast refresh).
import { readStoredUser } from "../../utils/session";

export const C = {
  bg: "#0a0a12", surface: "#12121f", text: "#f1f0ff", muted: "#8b87a8",
  primary: "#818cf8", accent: "#c084fc", border: "rgba(255,255,255,0.08)",
  grad: "linear-gradient(135deg,#4f46e5,#7c3aed)", red: "#f87171", green: "#34d399", amber: "#fbbf24",
};

export const cardStyle = {
  background: C.surface, border: `1px solid ${C.border}`, borderRadius: 16, padding: "1.25rem", minWidth: 0,
};

export const inputStyle = {
  width: "100%", padding: "0.7rem 0.9rem", borderRadius: 10, border: `1px solid rgba(255,255,255,0.1)`,
  background: "rgba(255,255,255,0.04)", color: C.text, fontFamily: "inherit", fontSize: "0.9rem",
  outline: "none", boxSizing: "border-box",
};

export const labelStyle = { display: "block", fontSize: "0.78rem", color: C.muted, marginBottom: "0.35rem", fontWeight: 500 };

export const btnStyle = (variant = "primary") => ({
  padding: "0.6rem 1.1rem", borderRadius: 10, fontFamily: "inherit", fontWeight: 600, fontSize: "0.85rem", cursor: "pointer",
  border: variant === "ghost" ? `1px solid rgba(255,255,255,0.12)` : variant === "danger" ? "1px solid rgba(248,113,113,0.35)" : "none",
  background: variant === "primary" ? C.grad : "transparent",
  color: variant === "danger" ? C.red : variant === "ghost" ? "#c4c1da" : "#fff",
  whiteSpace: "nowrap",
});

export const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");

export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");

export const fmtClock = (sec = 0) => {
  const t = Math.max(0, Math.floor(sec));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

export const errorText = (err, fallback = "Something went wrong") => err?.response?.data?.message || err?.message || fallback;

// Instructors only. Students and pending instructors see a message instead of the page.

export function isApprovedInstructorSession() {
  return !!localStorage.getItem("token") && readStoredUser()?.role === "instructor";
}
