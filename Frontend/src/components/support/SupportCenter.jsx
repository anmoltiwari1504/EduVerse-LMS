import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  listMyTickets, createTicket, getMyTicket, replyToMyTicket, closeMyTicket,
} from "../../services/supportService";

// Shared support screen for students and instructors. The server limits every call to the caller's own tickets.
const CATEGORIES = [
  ["account", "Account"], ["courses", "Courses"], ["payments", "Payments"],
  ["technical", "Technical problem"], ["content", "Content"], ["other", "Other"],
];
const PRIORITIES = [["low", "Low"], ["normal", "Normal"], ["high", "High"]];
const STATUS_LABEL = { open: "Open", in_progress: "In progress", waiting_user: "Waiting for you", resolved: "Resolved", closed: "Closed" };
const STATUS_COLOR = { open: "#115E59", in_progress: "#0E7490", waiting_user: "#B45309", resolved: "#047857", closed: "#64748B" };

const C = { text: "var(--text)", muted: "var(--muted)", border: "var(--border)", card: "var(--surface)", accent: "var(--primary)", red: "#B91C1C" };
const input = {
  width: "100%", background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 10,
  color: C.text, fontFamily: "inherit", fontSize: "0.9rem", padding: "0.6rem 0.8rem", outline: "none",
};
const btn = (variant = "primary") => ({
  padding: "0.55rem 1.1rem", borderRadius: 10, fontFamily: "inherit", fontSize: "0.86rem", fontWeight: 600, cursor: "pointer",
  border: variant === "ghost" ? "1px solid var(--border)" : "none",
  background: variant === "ghost" ? "var(--surface)" : variant === "danger" ? "var(--danger-soft)" : "var(--primary)",
  color: variant === "danger" ? C.red : variant === "ghost" ? C.text : "#fff",
});
const errText = (e, fallback) => e?.response?.data?.message || fallback;

function StatusPill({ status }) {
  const c = STATUS_COLOR[status] || C.muted;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "0.15rem 0.6rem", borderRadius: 999, border: `1px solid ${c}55`, color: c, fontSize: "0.72rem", fontWeight: 600, whiteSpace: "nowrap" }}>
      {STATUS_LABEL[status] || status}
    </span>
  );
}

function NewTicketForm({ role, onCreated, onCancel }) {
  const [form, setForm] = useState({ subject: "", category: "other", priority: "normal", message: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (form.subject.trim().length < 5) return setError("Subject must be at least 5 characters");
    if (form.message.trim().length < 10) return setError("Describe the problem in at least 10 characters");
    setSaving(true); setError("");
    try {
      const d = await createTicket(form);
      onCreated(d.ticket);
    } catch (err) {
      setError(errText(err, "Could not create the ticket. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }} aria-label="New support ticket">
      {error && <div role="alert" style={{ color: C.red, fontSize: "0.85rem" }}>{error}</div>}
      <label style={{ display: "block" }}>
        <span style={{ display: "block", fontSize: "0.8rem", color: C.muted, marginBottom: 5 }}>Subject</span>
        <input style={input} value={form.subject} onChange={set("subject")} maxLength={150} placeholder="Short summary of the problem" />
      </label>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
        <label style={{ display: "block" }}>
          <span style={{ display: "block", fontSize: "0.8rem", color: C.muted, marginBottom: 5 }}>Category</span>
          <select style={input} value={form.category} onChange={set("category")}>
            {CATEGORIES.map(([v, l]) => <option key={v} value={v} style={{ background: "#FFFFFF", color: "#0F172A" }}>{l}</option>)}
          </select>
        </label>
        <label style={{ display: "block" }}>
          <span style={{ display: "block", fontSize: "0.8rem", color: C.muted, marginBottom: 5 }}>Priority</span>
          <select style={input} value={form.priority} onChange={set("priority")}>
            {PRIORITIES.map(([v, l]) => <option key={v} value={v} style={{ background: "#FFFFFF", color: "#0F172A" }}>{l}</option>)}
          </select>
        </label>
      </div>
      <label style={{ display: "block" }}>
        <span style={{ display: "block", fontSize: "0.8rem", color: C.muted, marginBottom: 5 }}>
          Details {role === "instructor" ? "(courses, payouts or account)" : "(what happened and what you expected)"}
        </span>
        <textarea style={{ ...input, resize: "vertical" }} rows={5} maxLength={4000} value={form.message} onChange={set("message")} />
      </label>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
        <button type="button" style={btn("ghost")} onClick={onCancel}>Cancel</button>
        <button type="submit" style={btn()} disabled={saving}>{saving ? "Sending…" : "Send ticket"}</button>
      </div>
    </form>
  );
}

export default function SupportCenter({ role = "student" }) {
  const [searchParams] = useSearchParams();
  const initialTicket = searchParams.get("ticket");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [tickets, setTickets] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [selectedId, setSelectedId] = useState(() => initialTicket || null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [creating, setCreating] = useState(false);
  const [reply, setReply] = useState("");
  const [replying, setReplying] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [notice, setNotice] = useState("");

  // ticket list
  useEffect(() => {
    let alive = true;
    listMyTickets({ status: statusFilter || undefined, page, limit: 10 })
      .then((d) => {
        if (!alive) return;
        const list = d.tickets || [];
        setTickets(list);
        setPages(d.pages || 1);
        setListError("");
        setSelectedId((prev) => prev || list[0]?.id || null);
      })
      .catch((e) => { if (alive) setListError(errText(e, "Could not load your tickets")); })
      .finally(() => { if (alive) setListLoading(false); });
    return () => { alive = false; };
  }, [statusFilter, page, refresh]);

  // selected ticket
  useEffect(() => {
    if (!selectedId) return undefined;
    let alive = true;
    getMyTicket(selectedId)
      .then((d) => { if (alive) { setDetail(d.ticket); setDetailError(""); } })
      .catch((e) => { if (alive) setDetailError(errText(e, "Could not open this ticket")); })
      .finally(() => { if (alive) setDetailLoading(false); });
    return () => { alive = false; };
  }, [selectedId, refresh]);

  const open = (id) => { setCreating(false); setNotice(""); setReply(""); setDetail(null); setDetailError(""); setDetailLoading(true); setSelectedId(id); };
  const onCreated = (t) => { setCreating(false); setNotice("Ticket sent. Our team will reply here."); setSelectedId(t.id); setDetail(t); setDetailLoading(false); setRefresh((n) => n + 1); };

  const sendReply = async (e) => {
    e.preventDefault();
    if (!reply.trim()) return;
    setReplying(true); setDetailError("");
    try {
      await replyToMyTicket(selectedId, reply.trim());
      setReply("");
      setRefresh((n) => n + 1);
    } catch (err) {
      setDetailError(errText(err, "Your reply was not sent"));
    } finally {
      setReplying(false);
    }
  };

  const close = async () => {
    if (!window.confirm("Close this ticket? You can open a new one later.")) return;
    try {
      await closeMyTicket(selectedId);
      setRefresh((n) => n + 1);
    } catch (err) {
      setDetailError(errText(err, "The ticket could not be closed"));
    }
  };

  return (
    <div>
      <style>{`
        .sc-grid { display: grid; grid-template-columns: minmax(260px, 340px) minmax(0, 1fr); gap: 1.1rem; align-items: start; }
        @media (max-width: 820px) { .sc-grid { grid-template-columns: 1fr; } }
      `}</style>

      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: "1.2rem" }}>
        <div>
          <h1 style={{ fontSize: "clamp(1.5rem,3.5vw,2rem)", fontWeight: 800, letterSpacing: "-0.02em", color: C.text }}>Support</h1>
          <p style={{ color: C.muted, fontSize: "0.9rem", marginTop: 4 }}>Ask the EduVerse team for help. You only see your own tickets.</p>
        </div>
        <button type="button" style={btn()} onClick={() => { setCreating(true); setSelectedId(null); setDetail(null); setNotice(""); }}>+ New ticket</button>
      </div>

      {notice && <div role="status" style={{ color: "#047857", background: "var(--success-soft)", border: "1px solid rgba(16,185,129,0.3)", borderRadius: 10, padding: "0.6rem 0.9rem", fontSize: "0.85rem", fontWeight: 600, marginBottom: 12 }}>{notice}</div>}

      <div className="sc-grid">
        <section aria-label="Your tickets" style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: "1rem", boxShadow: "var(--shadow-sm)" }}>
          <label style={{ display: "block", marginBottom: 10 }}>
            <span style={{ display: "block", fontSize: "0.78rem", color: C.muted, marginBottom: 5 }}>Filter by status</span>
            <select style={input} value={statusFilter} onChange={(e) => { setListLoading(true); setPage(1); setStatusFilter(e.target.value); }}>
              <option value="" style={{ background: "#FFFFFF", color: "#0F172A" }}>All tickets</option>
              {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v} style={{ background: "#FFFFFF", color: "#0F172A" }}>{l}</option>)}
            </select>
          </label>

          {listLoading && <p role="status" style={{ color: C.muted, fontSize: "0.88rem" }}>Loading tickets…</p>}
          {listError && <p role="alert" style={{ color: C.red, fontSize: "0.88rem" }}>{listError}</p>}
          {!listLoading && !listError && tickets.length === 0 && <p style={{ color: C.muted, fontSize: "0.88rem" }}>No tickets yet. Use “New ticket” to ask for help.</p>}

          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
            {tickets.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => open(t.id)} aria-current={selectedId === t.id ? "true" : undefined} style={{
                  width: "100%", textAlign: "left", cursor: "pointer", fontFamily: "inherit", color: C.text,
                  background: selectedId === t.id ? "var(--primary-soft)" : "var(--bg)",
                  border: `1px solid ${selectedId === t.id ? "rgba(15, 118, 110,0.35)" : C.border}`, borderRadius: 12, padding: "0.7rem 0.8rem",
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                    <span style={{ fontSize: "0.72rem", color: C.muted }}>{t.ticketNo}</span>
                    <StatusPill status={t.status} />
                  </div>
                  <div style={{ fontWeight: 600, fontSize: "0.9rem", marginTop: 4, overflowWrap: "anywhere" }}>{t.subject}</div>
                  <div style={{ fontSize: "0.76rem", color: C.muted, marginTop: 2 }}>{t.category} · {t.priority} priority</div>
                </button>
              </li>
            ))}
          </ul>

          {pages > 1 && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, gap: 8 }}>
              <button type="button" style={btn("ghost")} disabled={page <= 1} onClick={() => { setListLoading(true); setPage((p) => p - 1); }}>← Prev</button>
              <span style={{ fontSize: "0.8rem", color: C.muted }}>{page} / {pages}</span>
              <button type="button" style={btn("ghost")} disabled={page >= pages} onClick={() => { setListLoading(true); setPage((p) => p + 1); }}>Next →</button>
            </div>
          )}
        </section>

        <section aria-label="Ticket detail" style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: "1.2rem", minWidth: 0, boxShadow: "var(--shadow-sm)" }}>
          {creating && (
            <>
              <h2 style={{ fontSize: "1.1rem", fontWeight: 700, color: C.text, marginBottom: 12 }}>New ticket</h2>
              <NewTicketForm role={role} onCreated={onCreated} onCancel={() => setCreating(false)} />
            </>
          )}

          {!creating && !selectedId && <p style={{ color: C.muted, fontSize: "0.9rem" }}>Select a ticket to read the conversation, or create a new one.</p>}

          {!creating && selectedId && detailLoading && <p role="status" style={{ color: C.muted }}>Opening ticket…</p>}
          {!creating && selectedId && detailError && !detail && <p role="alert" style={{ color: C.red }}>{detailError}</p>}

          {!creating && detail && (
            <>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 10, alignItems: "flex-start", marginBottom: 14 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: "0.74rem", color: C.muted }}>{detail.ticketNo} · {detail.category} · {detail.priority} priority</div>
                  <h2 style={{ fontSize: "1.15rem", fontWeight: 700, color: C.text, overflowWrap: "anywhere" }}>{detail.subject}</h2>
                </div>
                <StatusPill status={detail.status} />
              </div>

              {detailError && <div role="alert" style={{ color: C.red, fontSize: "0.85rem", marginBottom: 10 }}>{detailError}</div>}

              <ol aria-label="Conversation" style={{ listStyle: "none", padding: 0, margin: "0 0 16px", display: "flex", flexDirection: "column", gap: 10 }}>
                {detail.messages.map((m) => (
                  <li key={m.id} style={{
                    alignSelf: m.fromSupport ? "flex-start" : "flex-end", maxWidth: "min(560px, 100%)",
                    background: m.fromSupport ? "var(--primary-soft)" : "var(--bg)",
                    border: `1px solid ${m.fromSupport ? "rgba(15, 118, 110,0.28)" : C.border}`, borderRadius: 14, padding: "0.7rem 0.9rem",
                  }}>
                    <div style={{ fontSize: "0.72rem", color: C.muted, marginBottom: 4 }}>{m.fromSupport ? "EduVerse support" : "You"} · {new Date(m.createdAt).toLocaleString("en-IN")}</div>
                    <div style={{ color: C.text, fontSize: "0.9rem", lineHeight: 1.55, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{m.body}</div>
                  </li>
                ))}
              </ol>

              {detail.status === "closed" ? (
                <p style={{ color: C.muted, fontSize: "0.86rem" }}>This ticket is closed. Open a new ticket if you need more help.</p>
              ) : (
                <form onSubmit={sendReply} aria-label="Reply" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <textarea aria-label="Your reply" style={{ ...input, resize: "vertical" }} rows={3} maxLength={4000} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a reply" />
                  <div style={{ display: "flex", gap: 10, justifyContent: "space-between", flexWrap: "wrap" }}>
                    <button type="button" style={btn("danger")} onClick={close}>Close ticket</button>
                    <button type="submit" style={btn()} disabled={replying || !reply.trim()}>{replying ? "Sending…" : "Send reply"}</button>
                  </div>
                </form>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
