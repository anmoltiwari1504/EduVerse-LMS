import { useCallback, useEffect, useState } from "react";
import { PageHeader, Toolbar, Card, Table, Pager, Notice, Input, SelectField, T, fmtDate, errMsg } from "./ui";
import { listAuditLogs } from "../../services/adminPhase5Service";

const RESOURCE_OPTIONS = [
  { value: "", label: "All resources" }, { value: "course", label: "Courses" }, { value: "coupon", label: "Coupons" },
  { value: "user", label: "Users and instructors" }, { value: "support_ticket", label: "Support tickets" },
  { value: "announcement", label: "Announcements" }, { value: "refund", label: "Refunds" },
];

// Read-only view of the audit trail. There are no edit or delete controls, by design.
export default function AuditLogs() {
  const [action, setAction] = useState("");
  const [resourceType, setResourceType] = useState("");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ logs: [], pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    return listAuditLogs({
      action: action.trim() || undefined, resourceType: resourceType || undefined, search: search.trim() || undefined,
      from: from || undefined, to: to || undefined, page, limit: 25,
    })
      .then((d) => { setData({ logs: d.logs || [], pages: d.pages || 1, total: d.total || 0 }); setError(""); })
      .catch((e) => setError(errMsg(e, "Could not load the audit log")))
      .finally(() => setLoading(false));
  }, [action, resourceType, search, from, to, page]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const rows = data.logs.map((l) => [
    <span style={{ color: T.muted, whiteSpace: "nowrap" }}>{fmtDate(l.createdAt)}</span>,
    l.actorName || "—",
    <code style={{ fontSize: "0.8rem", color: T.accentSoft }}>{l.action}</code>,
    <span style={{ fontSize: "0.8rem", color: T.muted }}>{l.resourceType}{l.resourceId ? ` · ${l.resourceId.slice(-6)}` : ""}</span>,
    l.summary || "—",
  ]);

  return (
    <>
      <PageHeader title="Audit log" subtitle="Who changed what, and when. Entries cannot be edited or deleted." />
      <Toolbar>
        <div style={{ flex: "1 1 200px", maxWidth: 260 }}><Input aria-label="Action prefix" label="Action starts with" placeholder="e.g. coupon." value={action} onChange={(e) => { setPage(1); setAction(e.target.value); }} /></div>
        <div style={{ minWidth: 200 }}><SelectField label="Resource" value={resourceType} onChange={(v) => { setPage(1); setResourceType(v); }} options={RESOURCE_OPTIONS} /></div>
        <div style={{ flex: "1 1 200px", maxWidth: 300 }}><Input aria-label="Search" label="Search" placeholder="Summary, actor or id" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} /></div>
        <div style={{ minWidth: 150 }}><Input aria-label="From" label="From" type="date" value={from} onChange={(e) => { setPage(1); setFrom(e.target.value); }} /></div>
        <div style={{ minWidth: 150 }}><Input aria-label="To" label="To" type="date" value={to} onChange={(e) => { setPage(1); setTo(e.target.value); }} /></div>
      </Toolbar>

      {error && <Notice>{error}</Notice>}
      {loading && <p role="status" style={{ color: T.muted, marginBottom: 10 }}>Loading the audit log…</p>}
      {!loading && !error && data.logs.length === 0 && <Card><p style={{ color: T.muted }}>No entries match these filters.</p></Card>}
      {data.logs.length > 0 && <Table columns={["Time", "Actor", "Action", "Resource", "Summary"]} rows={rows} minWidth={860} />}
      {data.logs.length > 0 && <Card pad="0" style={{ marginTop: 0, borderTop: "none" }}><Pager page={page} pages={data.pages} total={data.total} onChange={setPage} /></Card>}
    </>
  );
}
