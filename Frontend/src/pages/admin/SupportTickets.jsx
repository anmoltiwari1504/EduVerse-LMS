import { useCallback, useEffect, useState } from "react";
import { PageHeader, Toolbar, Card, Btn, Badge, Notice, Pager, Input, SelectField, TextArea, T, fmtDate, errMsg, StatCard } from "./ui";
import { toast } from "react-toastify";
import API from "../../services/api";
import { getSupportOverview, listSupportTickets, getSupportTicket, updateSupportTicket, replySupportTicket } from "../../services/adminPhase5Service";

const STATUS = [
  { value: "", label: "All statuses" }, { value: "open", label: "Open" }, { value: "in_progress", label: "In progress" },
  { value: "waiting_user", label: "Waiting for user" }, { value: "resolved", label: "Resolved" }, { value: "closed", label: "Closed" },
];
const PRIORITY = ["low", "normal", "high", "urgent"];
const CATEGORY = ["account", "courses", "payments", "technical", "content", "other"];

// Support inbox for administrators: triage, assign, change status and reply. Every change is audited on the server.
export default function SupportTickets() {
  const [overview, setOverview] = useState(null);
  const [filters, setFilters] = useState({ status: "", priority: "", assigned: "", search: "" });
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ tickets: [], pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [admins, setAdmins] = useState([]);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  const load = useCallback(() => {
    setLoading(true);
    const params = { page, limit: 12, ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) };
    return listSupportTickets(params)
      .then((d) => { setData({ tickets: d.tickets || [], pages: d.pages || 1, total: d.total || 0 }); setError(""); })
      .catch((e) => setError(errMsg(e, "Could not load tickets")))
      .finally(() => setLoading(false));
  }, [filters, page]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load, refresh]);

  useEffect(() => {
    getSupportOverview().then((d) => setOverview(d.overview)).catch(() => setOverview(null));
    API.get("/anmol/users", { params: { role: "admin", status: "active" } })
      .then((r) => setAdmins(r.data?.users || []))
      .catch(() => setAdmins([]));
  }, [refresh]);

  useEffect(() => {
    if (!selectedId) { setDetail(null); return; }
    getSupportTicket(selectedId)
      .then((d) => setDetail(d.ticket))
      .catch((e) => { toast.error(errMsg(e, "Could not open ticket")); setDetail(null); });
  }, [selectedId, refresh]);

  const setFilter = (key) => (value) => { setPage(1); setFilters((f) => ({ ...f, [key]: value })); };

  const change = async (patch) => {
    setBusy(true);
    try {
      await updateSupportTicket(selectedId, patch);
      toast.success("Ticket updated");
      setRefresh((n) => n + 1);
    } catch (e) {
      toast.error(errMsg(e, "Could not update ticket"));
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    if (reply.trim().length < 1) return;
    setBusy(true);
    try {
      await replySupportTicket(selectedId, reply.trim());
      setReply("");
      toast.success("Reply sent");
      setRefresh((n) => n + 1);
    } catch (e) {
      toast.error(errMsg(e, "Could not send reply"));
    } finally {
      setBusy(false);
    }
  };

  const o = overview || {};
  return (
    <>
      <PageHeader title="Support" subtitle="Triage student and instructor tickets, assign them and reply." />
      <div className="rs-auto-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: "0.8rem", marginBottom: "1.2rem" }}>
        <StatCard label="Open" value={o.open ?? "—"} />
        <StatCard label="In progress" value={o.inProgress ?? "—"} />
        <StatCard label="Waiting for user" value={o.waiting ?? "—"} />
        <StatCard label="Urgent open" value={o.urgentOpen ?? "—"} />
        <StatCard label="Unassigned" value={o.unassignedOpen ?? "—"} />
        <StatCard label="Assigned to me" value={o.assignedToMe ?? "—"} />
      </div>
      <Toolbar>
        <Input placeholder="Search ticket no. or subject" value={filters.search} onChange={(e) => setFilter("search")(e.target.value)} />
        <SelectField value={filters.status} onChange={setFilter("status")} options={STATUS} />
        <SelectField value={filters.priority} onChange={setFilter("priority")} options={[{ value: "", label: "All priorities" }, ...PRIORITY.map((p) => ({ value: p, label: p }))]} />
        <SelectField value={filters.assigned} onChange={setFilter("assigned")} options={[{ value: "", label: "Any assignee" }, { value: "me", label: "Assigned to me" }, { value: "unassigned", label: "Unassigned" }]} />
      </Toolbar>
      {error && <Notice>{error}</Notice>}

      <div className="rs-grid-2" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.25fr)", gap: "1rem", alignItems: "start" }}>
        <Card pad="0" style={{ overflow: "hidden" }}>
          {loading && <div style={{ padding: "1.2rem", color: T.muted }}>Loading tickets…</div>}
          {!loading && data.tickets.length === 0 && <div style={{ padding: "1.2rem", color: T.muted }}>No tickets match these filters.</div>}
          {data.tickets.map((t) => (
            <button key={t.id} onClick={() => setSelectedId(t.id)} style={{
              display: "block", width: "100%", textAlign: "left", padding: "0.9rem 1.1rem", background: selectedId === t.id ? "rgba(129,140,248,0.10)" : "transparent",
              border: "none", borderBottom: `1px solid ${T.border}`, color: T.text, cursor: "pointer", fontFamily: "inherit",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 4 }}>
                <span style={{ fontSize: "0.75rem", color: T.muted }}>{t.ticketNo}</span>
                <Badge>{t.status.replace("_", " ")}</Badge>
              </div>
              <div style={{ fontWeight: 600, fontSize: "0.9rem", marginBottom: 4 }}>{t.subject}</div>
              <div style={{ fontSize: "0.75rem", color: T.muted }}>
                {t.requester?.name || "Deleted account"} · {t.requester?.role} · {t.priority} · {t.assignee ? `assigned to ${t.assignee.name}` : "unassigned"}
              </div>
            </button>
          ))}
          <div style={{ padding: "0.6rem 1rem" }}><Pager page={page} pages={data.pages} total={data.total} onChange={setPage} /></div>
        </Card>

        <Card>
          {!selectedId && <div style={{ color: T.muted }}>Select a ticket to read the conversation.</div>}
          {selectedId && !detail && <div style={{ color: T.muted }}>Loading ticket…</div>}
          {detail && (
            <>
              <div style={{ fontSize: "0.75rem", color: T.muted }}>{detail.ticketNo} · opened {fmtDate(detail.createdAt)}</div>
              <h3 style={{ fontSize: "1.1rem", fontWeight: 700, margin: "0.3rem 0 0.2rem" }}>{detail.subject}</h3>
              <div style={{ fontSize: "0.8rem", color: T.muted, marginBottom: "1rem" }}>
                {detail.requester?.name} ({detail.requester?.email}) · {detail.requester?.role}
              </div>

              <div className="rs-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.7rem", marginBottom: "1rem" }}>
                <SelectField label="Status" value={detail.status} disabled={busy}
                  onChange={(v) => change({ status: v })}
                  options={STATUS.filter((s) => s.value)} />
                <SelectField label="Priority" value={detail.priority} disabled={busy}
                  onChange={(v) => change({ priority: v })} options={PRIORITY.map((p) => ({ value: p, label: p }))} />
                <SelectField label="Category" value={detail.category} disabled={busy}
                  onChange={(v) => change({ category: v })} options={CATEGORY.map((c) => ({ value: c, label: c }))} />
                <SelectField label="Assigned to" value={detail.assignee?.id || ""} disabled={busy}
                  onChange={(v) => change({ assignedTo: v || null })}
                  options={[{ value: "", label: "Unassigned" }, ...admins.map((a) => ({ value: a.id || a._id, label: a.name || a.usermail }))]} />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem", maxHeight: 360, overflowY: "auto", marginBottom: "1rem" }}>
                {detail.messages.map((m) => (
                  <div key={m.id} style={{
                    alignSelf: m.authorRole === "admin" ? "flex-end" : "flex-start", maxWidth: "85%",
                    background: m.authorRole === "admin" ? "rgba(79,70,229,0.18)" : "rgba(255,255,255,0.04)",
                    border: `1px solid ${T.border}`, borderRadius: 12, padding: "0.6rem 0.8rem",
                  }}>
                    <div style={{ fontSize: "0.72rem", color: T.muted, marginBottom: 4 }}>{m.author} ({m.authorRole}) · {fmtDate(m.createdAt)}</div>
                    <div style={{ fontSize: "0.88rem", whiteSpace: "pre-wrap" }}>{m.body}</div>
                  </div>
                ))}
              </div>

              {detail.status === "closed" ? (
                <Notice tone="info">This ticket is closed. Change the status to reopen it before replying.</Notice>
              ) : (
                <>
                  <TextArea label="Reply to the user" rows={3} value={reply} onChange={(e) => setReply(e.target.value)} maxLength={4000} />
                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
                    <Btn onClick={send} disabled={busy || !reply.trim()}>{busy ? "Sending…" : "Send reply"}</Btn>
                  </div>
                </>
              )}
            </>
          )}
        </Card>
      </div>
    </>
  );
}
