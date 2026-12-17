import { useCallback, useEffect, useState } from "react";
import { PageHeader, Toolbar, Card, Table, Btn, Badge, Modal, Notice, Pager, TextArea, T, fmtDate, money, errMsg, StatCard } from "./ui";
import { toast } from "react-toastify";
import { getRefundOverview, listRefunds, getRefund, approveRefund, rejectRefund, recordRefundSettlement } from "../../services/adminPhase5Service";

const TABS = [
  { value: "requested", label: "Open" }, { value: "approved", label: "Approved" }, { value: "rejected", label: "Rejected" }, { value: "", label: "All" },
];
const BANNER = "Decisions are recorded here. EduVerse does not send money from this screen. Any return of money is made and recorded separately.";

// Refund REQUEST review. Approve, reject and record settlement change only the request record.
export default function Refunds() {
  const [tab, setTab] = useState("requested");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ refunds: [], pages: 1, total: 0 });
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [note, setNote] = useState("");
  const [override, setOverride] = useState(false);
  const [reference, setReference] = useState("");
  const [settleNote, setSettleNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  const load = useCallback(() => {
    setLoading(true);
    return listRefunds({ status: tab || undefined, page, limit: 10 })
      .then((d) => { setData({ refunds: d.refunds || [], pages: d.pages || 1, total: d.total || 0 }); setError(""); })
      .catch((e) => setError(errMsg(e, "Could not load refund requests")))
      .finally(() => setLoading(false));
  }, [tab, page]);

  useEffect(() => { load(); }, [load, refresh]);
  useEffect(() => { getRefundOverview().then((d) => setOverview(d.overview)).catch(() => setOverview(null)); }, [refresh]);
  useEffect(() => {
    if (!openId) { setDetail(null); return; }
    getRefund(openId).then((d) => setDetail(d.refund)).catch((e) => { toast.error(errMsg(e, "Could not open request")); setOpenId(null); });
  }, [openId, refresh]);

  const close = () => { setOpenId(null); setNote(""); setOverride(false); setReference(""); setSettleNote(""); };

  const act = async (fn, okMsg) => {
    setBusy(true);
    try {
      await fn();
      toast.success(okMsg);
      setRefresh((n) => n + 1);
    } catch (e) {
      toast.error(errMsg(e, "Action failed"));
    } finally {
      setBusy(false);
    }
  };

  const approve = () => act(async () => {
    await approveRefund(openId, { note: note.trim() || undefined, override: override || undefined });
  }, "Request approved (decision recorded)");
  const reject = () => act(async () => { await rejectRefund(openId, note.trim()); }, "Request rejected");
  const settle = () => act(async () => {
    await recordRefundSettlement(openId, { reference: reference.trim(), note: settleNote.trim() || undefined });
  }, "Settlement recorded");

  const o = overview || {};
  const rows = data.refunds.map((r) => [
    <div><div style={{ fontWeight: 600 }}>{r.student?.name || "Deleted account"}</div><div style={{ fontSize: "0.75rem", color: T.muted }}>{r.student?.email}</div></div>,
    r.course?.title || "Deleted course",
    <b>{money(r.amount)}</b>,
    <span style={{ fontSize: "0.8rem", color: T.muted }}>{fmtDate(r.createdAt)}</span>,
    <Badge>{r.status}</Badge>,
    <Btn small variant="ghost" onClick={() => setOpenId(r.id)}>Review</Btn>,
  ]);

  const checks = detail?.currentEligibility?.checks || [];
  const failed = detail?.currentEligibility?.failedChecks || [];

  return (
    <>
      <PageHeader title="Refund requests" subtitle="Review student refund requests and record decisions." />
      <Notice tone="info">{BANNER}</Notice>
      <div className="rs-auto-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: "0.8rem", margin: "1rem 0" }}>
        <StatCard label="Open requests" value={o.requested?.count ?? "—"} />
        <StatCard label="Open amount" value={o.requested ? money(o.requested.amount) : "—"} />
        <StatCard label="Approved" value={o.approved?.count ?? "—"} />
        <StatCard label="Approved amount" value={o.approved ? money(o.approved.amount) : "—"} />
        <StatCard label="Settlements recorded" value={o.settlementRecorded?.count ?? "—"} />
      </div>
      <Toolbar>
        {TABS.map((t) => (
          <Btn key={t.value || "all"} small variant={tab === t.value ? "primary" : "ghost"} onClick={() => { setPage(1); setTab(t.value); }}>{t.label}</Btn>
        ))}
      </Toolbar>
      {error && <Notice>{error}</Notice>}
      {loading ? <Card><div style={{ color: T.muted }}>Loading requests…</div></Card>
        : data.refunds.length === 0 ? <Card><div style={{ color: T.muted }}>No requests in this view.</div></Card>
        : <Table columns={["Student", "Course", "Amount", "Requested", "Status", ""]} rows={rows} minWidth={760} />}
      <div style={{ marginTop: 12 }}><Pager page={page} pages={data.pages} total={data.total} onChange={setPage} /></div>

      {openId && (
        <Modal title="Refund request" onClose={close} footer={<Btn variant="ghost" onClick={close}>Close</Btn>}>
          {!detail ? <div style={{ color: T.muted }}>Loading…</div> : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem", fontSize: "0.88rem" }}>
              <div><b>{detail.student?.name}</b> · {detail.course?.title} · {money(detail.amount)} · <Badge>{detail.status}</Badge></div>
              <div style={{ color: T.muted }}>Reason given: {detail.reason}</div>

              <div>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>Rules today</div>
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                  {checks.map((c) => (
                    <li key={c.key} style={{ color: c.pass ? T.text : "#f87171" }}>{c.pass ? "✓" : "✕"} {c.label}</li>
                  ))}
                </ul>
                {detail.status === "requested" && failed.length > 0 && <div style={{ color: T.muted, fontSize: "0.8rem", marginTop: 6 }}>Approving needs the override box below, with a reason.</div>}
              </div>

              {detail.status === "requested" && (
                <>
                  <TextArea label="Decision note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
                  {failed.length > 0 && (
                    <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <input type="checkbox" checked={override} onChange={(e) => setOverride(e.target.checked)} /> Approve anyway (override, needs a note of 10+ characters)
                    </label>
                  )}
                  <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
                    <Btn variant="danger" disabled={busy || note.trim().length < 5} onClick={reject}>Reject</Btn>
                    <Btn disabled={busy || (failed.length > 0 && (!override || note.trim().length < 10))} onClick={approve}>Approve (record decision)</Btn>
                  </div>
                </>
              )}

              {detail.status === "approved" && detail.settlement?.status !== "recorded" && (
                <div style={{ borderTop: `1px solid ${T.border}`, paddingTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ fontWeight: 600 }}>Record a settlement done outside EduVerse</div>
                  <input className="adm-input" placeholder="Bank or payment reference (3+ characters)" value={reference} onChange={(e) => setReference(e.target.value)} style={{ padding: "0.55rem 0.8rem", borderRadius: 8, background: "rgba(255,255,255,0.04)", border: `1px solid ${T.border}`, color: T.text }} />
                  <TextArea label="Note" rows={2} value={settleNote} onChange={(e) => setSettleNote(e.target.value)} />
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <Btn disabled={busy || reference.trim().length < 3} onClick={settle}>Record settlement</Btn>
                  </div>
                </div>
              )}
              {detail.settlement?.status === "recorded" && <div style={{ color: T.muted }}>Settlement recorded · reference {detail.settlement.reference}</div>}

              <div>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>History</div>
                {(detail.history || []).map((h, i) => (
                  <div key={i} style={{ fontSize: "0.8rem", color: T.muted }}>{fmtDate(h.at)} · {h.action.replace(/_/g, " ")}{h.note ? ` — ${h.note}` : ""}</div>
                ))}
              </div>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
