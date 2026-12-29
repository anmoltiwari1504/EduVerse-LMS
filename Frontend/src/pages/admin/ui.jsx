/* eslint-disable react-refresh/only-export-components -- shared theme tokens and formatters are intentionally co-located with the admin UI primitives */
// Shared admin UI primitives — same look as the public site (dark, glass cards, indigo→violet).
import { useState } from "react";

export const T = {
  bg: "var(--bg)",
  card: "var(--surface)",
  cardHover: "var(--surface-subtle)",
  border: "var(--border)",
  borderHi: "rgba(79, 70, 229, 0.35)",
  text: "var(--text)",
  muted: "var(--muted)",
  accent: "var(--primary)",
  accentSoft: "var(--primary)",
  grad: "var(--gradient-primary)",
  gradText: "var(--gradient-hero)",
  green: "#047857",
  amber: "#B45309",
  red: "#B91C1C",
};

const STATUS = {
  active: ["#047857", "var(--success-soft)"],
  completed: ["#047857", "var(--success-soft)"],
  published: ["#047857", "var(--success-soft)"],
  pending: ["#B45309", "var(--warning-soft)"],
  draft: ["#B45309", "var(--warning-soft)"],
  blocked: ["#B91C1C", "var(--danger-soft)"],
  cancelled: ["#B91C1C", "var(--danger-soft)"],
  student: ["#4338CA", "var(--primary-soft)"],
  instructor: ["#6D28D9", "rgba(124, 58, 237, 0.12)"],
  admin: ["#0E7490", "var(--accent-soft)"],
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
  return (
    <div
      onMouseEnter={() => hover && setH(true)}
      onMouseLeave={() => hover && setH(false)}
      style={{
        background: T.card, border: `1px solid ${h ? T.borderHi : T.border}`,
        borderRadius: 16, padding: pad, boxShadow: h ? "var(--shadow-md)" : "var(--shadow-sm)",
        transition: "border-color .22s, transform .22s, box-shadow .22s",
        transform: h ? "translateY(-3px)" : "none", ...style,
      }}
    >
      {children}
    </div>
  );
}

export function Btn({ children, variant = "primary", small, style, ...rest }) {
  const base = {
    padding: small ? "0.35rem 0.8rem" : "0.55rem 1.2rem",
    borderRadius: 8, fontFamily: "inherit", fontSize: small ? "0.78rem" : "0.85rem",
    fontWeight: 500, cursor: "pointer", transition: "opacity .2s, transform .2s, border-color .2s",
    whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: 6,
  };
  const v = {
    primary: { border: "none", background: T.grad, color: "#fff" },
    ghost: { border: `1px solid var(--border)`, background: "var(--surface)", color: T.text },
    success: { border: `1px solid rgba(16,185,129,0.35)`, background: "var(--success-soft)", color: T.green },
    danger: { border: `1px solid rgba(239,68,68,0.35)`, background: "var(--danger-soft)", color: T.red },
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
          fontSize: "1.3rem", background: "var(--primary-soft)",
          border: `1px solid ${T.borderHi}`,
        }}>{icon}</div>
      </div>
    </Card>
  );
}

export function Avatar({ name, size = 36, src }) {
  if (src) {
    return (
      <img
        src={src}
        alt={name || "Avatar"}
        style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }}
      />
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

export const field = {
  background: "var(--surface)", border: `1px solid var(--border)`, borderRadius: 10,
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
      {options.map((o) => <option key={o} style={{ background: "#FFFFFF", color: "#0F172A" }}>{o}</option>)}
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
                  borderBottom: `1px solid ${T.border}`, background: "var(--surface-subtle)",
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
    </Card>
  );
}

// Real pager: pass the page data from the API (pages, page, total) and a change handler.
export function Pager({ page, pages, total, onChange }) {
  if (!pages || pages < 1) return null;
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, padding: "0.9rem 1.2rem", borderTop: `1px solid ${T.border}` }}>
      <span style={{ color: T.muted, fontSize: "0.8rem" }}>Page {page} of {pages} · {total} in total</span>
      <div style={{ display: "flex", gap: 6 }}>
        <Btn variant="ghost" small disabled={page <= 1} onClick={() => onChange(page - 1)}>← Prev</Btn>
        <Btn variant="ghost" small disabled={page >= pages} onClick={() => onChange(page + 1)}>Next →</Btn>
      </div>
    </div>
  );
}

export function Notice({ tone = "error", children }) {
  const c = { error: [T.red, "var(--danger-soft)"], info: ["#4338CA", "var(--primary-soft)"], success: [T.green, "var(--success-soft)"], warn: [T.amber, "var(--warning-soft)"] }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} style={{ padding: "0.7rem 1rem", borderRadius: 10, background: c[1], border: `1px solid ${c[0]}44`, color: c[0], fontSize: "0.84rem", lineHeight: 1.5, marginBottom: "0.9rem" }}>
      {children}
    </div>
  );
}

export function SelectField({ label, value, onChange, options, style, ...rest }) {
  return (
    <label style={{ display: "block" }}>
      {label && <span style={{ display: "block", fontSize: "0.78rem", color: T.muted, marginBottom: 6, fontWeight: 500 }}>{label}</span>}
      <select className="adm-input" value={value} onChange={(e) => onChange(e.target.value)} style={{ ...field, cursor: "pointer", width: "100%", ...style }} {...rest}>
        {options.map((o) => <option key={o.value} value={o.value} style={{ background: "#FFFFFF", color: "#0F172A" }}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function TextArea({ label, rows = 3, ...rest }) {
  return (
    <label style={{ display: "block" }}>
      {label && <span style={{ display: "block", fontSize: "0.78rem", color: T.muted, marginBottom: 6, fontWeight: 500 }}>{label}</span>}
      <textarea className="adm-input" rows={rows} style={{ ...field, width: "100%", resize: "vertical" }} {...rest} />
    </label>
  );
}

export const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const fmtDate = (d) => (d ? new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
// server message first, then the given fallback
export const errMsg = (err, fallback = "Something went wrong") => err?.response?.data?.message || fallback;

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
      position: "fixed", inset: 0, zIndex: 300, background: "var(--glass-modal-overlay)", backdropFilter: "blur(6px)",
      display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem",
    }}>
      <div className="rs-modal adm-modal glass-modal" onClick={(e) => e.stopPropagation()} style={{
        width: "100%", maxWidth: 520, maxHeight: "90vh", overflowY: "auto", color: T.text,
        borderRadius: 16, padding: "1.6rem",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.2rem" }}>
          <h3 style={{ fontSize: "1.15rem", fontWeight: 700 }}>{title}</h3>
          <button type="button" aria-label="Close" onClick={onClose} style={{ background: "transparent", border: "none", cursor: "pointer", color: T.muted, fontSize: "1.2rem", lineHeight: 1, padding: "0.5rem", margin: "-0.5rem -0.5rem -0.5rem 0" }}>✕</button>
        </div>
        {children}
        {footer && <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: "1.4rem" }}>{footer}</div>}
      </div>
    </div>
  );
}
