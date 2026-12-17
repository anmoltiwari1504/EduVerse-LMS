// Shared admin UI primitives — same look as the public site (dark, glass cards, indigo→violet).
import { useState } from "react";
import { useScrollReveal } from "../../hooks/useScrollReveal";

// eslint-disable-next-line react-refresh/only-export-components
export const T = {
  bg: "#0a0a12",
  card: "rgba(255,255,255,0.035)",
  cardHover: "rgba(255,255,255,0.06)",
  border: "rgba(255,255,255,0.07)",
  borderHi: "rgba(129,140,248,0.25)",
  text: "#f1f0ff",
  muted: "#8b87a8",
  accent: "#818cf8",
  accentSoft: "#a5b4fc",
  grad: "linear-gradient(135deg,#4f46e5,#7c3aed)",
  gradText: "linear-gradient(135deg,#818cf8,#c084fc)",
  green: "#22c55e",
  amber: "#f59e0b",
  red: "#ef4444",
};

const STATUS = {
  active: [T.green, "rgba(34,197,94,0.12)"],
  completed: [T.green, "rgba(34,197,94,0.12)"],
  published: [T.green, "rgba(34,197,94,0.12)"],
  pending: [T.amber, "rgba(245,158,11,0.12)"],
  draft: [T.amber, "rgba(245,158,11,0.12)"],
  blocked: [T.red, "rgba(239,68,68,0.12)"],
  cancelled: [T.red, "rgba(239,68,68,0.12)"],
  student: [T.accentSoft, "rgba(129,140,248,0.12)"],
  instructor: ["#c084fc", "rgba(192,132,252,0.12)"],
  admin: ["#38bdf8", "rgba(56,189,248,0.12)"],
};

export function Badge({ children, kind }) {
  const [c, bg] = STATUS[kind || String(children).toLowerCase()] || [T.muted, T.card];
  return (
    <span
      style={{
        display: "inline-flex", alignItems: "center", gap: 6,
        padding: "0.2rem 0.65rem", borderRadius: 999, background: bg, color: c,
        fontSize: "0.72rem", fontWeight: 600, textTransform: "capitalize",
        border: `1px solid ${c}33`, whiteSpace: "nowrap",
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: c }} />
      {children}
    </span>
  );
}

export function Card({ children, style, pad = "1.4rem", hover = false }) {
  const [h, setH] = useState(false);
  const ref = useScrollReveal({ y: 30, start: "top 95%" });
  return (
    <div
      ref={ref}
      onMouseEnter={() => hover && setH(true)}
      onMouseLeave={() => hover && setH(false)}
      style={{
        background: T.card, border: `1px solid ${h ? T.borderHi : T.border}`,
        borderRadius: 16, padding: pad, transition: "border-color .3s, transform .3s, box-shadow .3s",
        transform: h ? "translateY(-6px)" : "none", boxShadow: h ? "0 20px 40px rgba(0,0,0,0.3)" : "none", ...style,
      }}
    >
      {children}
    </div>
  );
}

export function Btn({ children, variant = "primary", small, style, ...rest }) {
  const base = {
    padding: small ? "0.35rem 0.8rem" : "0.55rem 1.2rem",
    borderRadius: small ? 8 : 10, fontFamily: "inherit", fontSize: small ? "0.78rem" : "0.85rem",
    fontWeight: 500, cursor: "pointer", transition: "opacity .2s, transform .2s, border-color .2s",
    whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: 6,
  };
  const v = {
    primary: { border: "none", background: T.grad, color: "#fff" },
    ghost: { border: `1px solid rgba(255,255,255,0.12)`, background: "transparent", color: T.muted },
    success: { border: `1px solid ${T.green}55`, background: "rgba(34,197,94,0.1)", color: T.green },
    danger: { border: `1px solid ${T.red}55`, background: "rgba(239,68,68,0.1)", color: T.red },
  }[variant];
  return (
    <button className={`adm-btn adm-btn-${variant}`} style={{ ...base, ...v, ...style }} {...rest}>
      {children}
    </button>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", alignItems: "flex-end", justifyContent: "space-between", marginBottom: "1.6rem" }}>
      <div>
        <h1 style={{ fontSize: "1.7rem", fontWeight: 800, letterSpacing: "-0.02em" }}>{title}</h1>
        {subtitle && <p style={{ color: T.muted, fontSize: "0.9rem", marginTop: 2 }}>{subtitle}</p>}
      </div>
      {actions && <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, delta, up, icon }) {
  return (
    <Card hover>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ color: T.muted, fontSize: "0.8rem", fontWeight: 500 }}>{label}</div>
          <div style={{ fontSize: "1.8rem", fontWeight: 800, margin: "0.3rem 0 0.4rem" }}>{value}</div>
          <span style={{ fontSize: "0.78rem", fontWeight: 600, color: up ? T.green : T.red }}>
            {up ? "▲" : "▼"} {delta} <span style={{ color: T.muted, fontWeight: 400 }}>vs last month</span>
          </span>
        </div>
        <div style={{
          width: 44, height: 44, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: "1.3rem", background: "linear-gradient(135deg,rgba(79,70,229,0.2),rgba(124,58,237,0.15))",
          border: `1px solid ${T.borderHi}`,
        }}>{icon}</div>
      </div>
    </Card>
  );
}

export function Avatar({ name, size = 36, src }) {
  if (src) {
    return (
      <img src={src} alt={name || "Profile photo"} style={{
        width: size, height: size, borderRadius: "50%", objectFit: "cover", flexShrink: 0,
      }} />
    );
  }
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%", background: T.grad, color: "#fff",
      display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700,
      fontSize: size * 0.4, flexShrink: 0,
    }}>{name?.charAt(0).toUpperCase()}</div>
  );
}

const field = {
  background: "rgba(255,255,255,0.04)", border: `1px solid rgba(255,255,255,0.12)`, borderRadius: 8,
  color: T.text, fontFamily: "inherit", fontSize: "0.85rem", padding: "0.55rem 0.9rem", outline: "none",
};

export function SearchInput({ placeholder = "Search…" }) {
  return (
    <div style={{ position: "relative", flex: "1 1 220px", maxWidth: 340 }}>
      <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: T.muted, fontSize: "0.85rem" }}>🔍</span>
      <input className="adm-input" placeholder={placeholder} style={{ ...field, width: "100%", paddingLeft: "2.2rem" }} />
    </div>
  );
}

export function Select({ options, style }) {
  return (
    <select className="adm-input" style={{ ...field, cursor: "pointer", ...style }}>
      {options.map((o) => <option key={o} style={{ background: "#12121f" }}>{o}</option>)}
    </select>
  );
}

export function Input({ label, ...rest }) {
  return (
    <label style={{ display: "block" }}>
      <span style={{ display: "block", fontSize: "0.78rem", color: T.muted, marginBottom: 6, fontWeight: 500 }}>{label}</span>
      <input className="adm-input" style={{ ...field, width: "100%" }} {...rest} />
    </label>
  );
}

export function Toolbar({ children }) {
  return <div style={{ display: "flex", flexWrap: "wrap", gap: "0.7rem", marginBottom: "1rem", alignItems: "center" }}>{children}</div>;
}

export function Table({ columns, rows, minWidth = 720 }) {
  return (
    <Card pad="0" style={{ overflow: "hidden" }}>
      <div className="rs-scroll-x" style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth }}>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c} style={{
                  textAlign: "left", padding: "0.9rem 1.2rem", fontSize: "0.72rem", fontWeight: 600,
                  color: T.muted, textTransform: "uppercase", letterSpacing: "0.06em",
                  borderBottom: `1px solid ${T.border}`, background: "rgba(255,255,255,0.02)",
                }}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, i) => (
              <tr key={i} className="adm-row" style={{ borderBottom: i < rows.length - 1 ? `1px solid ${T.border}` : "none" }}>
                {cells.map((cell, j) => (
                  <td key={j} style={{ padding: "0.85rem 1.2rem", fontSize: "0.86rem", verticalAlign: "middle" }}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination />
    </Card>
  );
}

export function Pagination() {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, padding: "0.9rem 1.2rem", borderTop: `1px solid ${T.border}` }}>
      <span style={{ color: T.muted, fontSize: "0.8rem" }}>Showing 1–8 of 48</span>
      <div style={{ display: "flex", gap: 6 }}>
        <Btn variant="ghost" small>← Prev</Btn>
        {[1, 2, 3].map((n) => (
          <Btn key={n} variant={n === 1 ? "primary" : "ghost"} small>{n}</Btn>
        ))}
        <Btn variant="ghost" small>Next →</Btn>
      </div>
    </div>
  );
}

export function UserCell({ name, sub }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <Avatar name={name} />
      <div>
        <div style={{ fontWeight: 600 }}>{name}</div>
        <div style={{ color: T.muted, fontSize: "0.76rem" }}>{sub}</div>
      </div>
    </div>
  );
}

export function Modal({ title, children, footer, onClose }) {
  return (
    <div onClick={onClose} style={{
      position: "fixed", inset: 0, zIndex: 300, background: "rgba(10,10,18,0.8)", backdropFilter: "blur(10px)",
      display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem",
    }}>
      <div className="rs-modal rs-st-modal" onClick={(e) => e.stopPropagation()} style={{
        width: "100%", maxWidth: 520, maxHeight: "90vh", overflowY: "auto", background: "#12121f",
        border: `1px solid ${T.borderHi}`, borderRadius: 16, padding: "1.6rem", boxShadow: "0 30px 60px rgba(0,0,0,0.5)",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.2rem" }}>
          <h3 style={{ fontSize: "1.15rem", fontWeight: 700 }}>{title}</h3>
          <button type="button" aria-label="Close" onClick={onClose} style={{ background: "transparent", border: "none", cursor: "pointer", color: T.muted, fontSize: "1.2rem", lineHeight: 1, padding: "0.5rem", margin: "-0.5rem -0.5rem -0.5rem 0" }}>✕</button>
        </div>
        {children}
        {footer && <div className="rs-st-modal-footer" style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: "1.4rem" }}>{footer}</div>}
      </div>
    </div>
  );
}
