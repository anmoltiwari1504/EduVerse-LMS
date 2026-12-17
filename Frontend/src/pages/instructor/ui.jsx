// Shared components for the instructor pages.
import { C, cardStyle, labelStyle, btnStyle, isApprovedInstructorSession } from "./theme";

export function Card({ children, style }) {
  return <div style={{ ...cardStyle, ...style }}>{children}</div>;
}

export function Button({ variant = "primary", style, disabled, children, ...rest }) {
  return (
    <button type="button" disabled={disabled} style={{ ...btnStyle(variant), opacity: disabled ? 0.6 : 1, cursor: disabled ? "not-allowed" : "pointer", ...style }} {...rest}>
      {children}
    </button>
  );
}

export function Field({ label, hint, children, style }) {
  return (
    <div style={{ minWidth: 0, ...style }}>
      {label && <label style={labelStyle}>{label}</label>}
      {children}
      {hint && <div style={{ color: "#6b7280", fontSize: "0.72rem", marginTop: 4 }}>{hint}</div>}
    </div>
  );
}

export function Message({ type = "error", text }) {
  if (!text) return null;
  return (
    <div role={type === "error" ? "alert" : "status"} style={{ fontSize: "0.85rem", color: type === "error" ? "#fca5a5" : "#a5b4fc", padding: "0.5rem 0" }}>
      {text}
    </div>
  );
}

export function Badge({ children, tone = "neutral" }) {
  const colors = {
    neutral: { bg: "rgba(255,255,255,0.06)", fg: C.muted },
    live: { bg: "rgba(52,211,153,0.12)", fg: C.green },
    draft: { bg: "rgba(251,191,36,0.12)", fg: C.amber },
    free: { bg: "rgba(129,140,248,0.14)", fg: "#a5b4fc" },
    danger: { bg: "rgba(248,113,113,0.12)", fg: C.red },
  }[tone];
  return (
    <span style={{ display: "inline-block", fontSize: "0.72rem", padding: "0.2rem 0.6rem", borderRadius: 999, background: colors.bg, color: colors.fg, whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}

export function ProgressBar({ value = 0 }) {
  return (
    <div style={{ height: 6, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden", minWidth: 60 }}>
      <div style={{ width: `${Math.min(100, Math.max(0, value))}%`, height: "100%", borderRadius: 999, background: C.grad }} />
    </div>
  );
}

export function Pager({ page, pages, onChange }) {
  if (!pages || pages <= 1) return null;
  return (
    <div style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: "flex-end", marginTop: "1rem", color: C.muted, fontSize: "0.85rem" }}>
      <Button variant="ghost" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</Button>
      <span>Page {page} of {pages}</span>
      <Button variant="ghost" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</Button>
    </div>
  );
}

export function Empty({ children }) {
  return <div style={{ color: C.muted, fontSize: "0.9rem", padding: "1.5rem 0", textAlign: "center" }}>{children}</div>;
}

export function InstructorGate({ children }) {
  if (!isApprovedInstructorSession()) {
    return (
      <section style={{ padding: "8rem 2rem", minHeight: "60vh", background: C.bg, textAlign: "center" }}>
        <h1 style={{ fontSize: "1.6rem", fontWeight: 700, marginBottom: "0.75rem" }}>Instructor area</h1>
        <p style={{ color: C.muted, marginBottom: "1.5rem" }}>Sign in with an approved instructor account to see this page.</p>
      </section>
    );
  }
  return children;
}
