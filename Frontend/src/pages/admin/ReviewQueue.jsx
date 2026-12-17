import { useCallback, useEffect, useState } from "react";
import { PageHeader, Card, Btn, Badge, Notice, T, fmtDate, errMsg } from "./ui";
import { toast } from "react-toastify";
import { getReviewQueue, approveInstructor, rejectInstructor, restoreCourse } from "../../services/adminPhase5Service";

// Things waiting for an admin decision. Each action calls the same endpoint the rest of the admin uses.
export default function ReviewQueue() {
  const [queue, setQueue] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => getReviewQueue()
    .then((d) => { setQueue(d); setError(""); })
    .catch((e) => setError(errMsg(e, "Could not load the review queue"))), []);

  useEffect(() => { load(); }, [load]);

  const run = async (fn, okMsg) => {
    setBusy(true);
    try { await fn(); toast.success(okMsg); await load(); }
    catch (e) { toast.error(errMsg(e, "Action failed")); }
    finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Review queue" subtitle="Instructor applications and suspended courses waiting for a decision." />
      {error && <Notice>{error}</Notice>}
      {!queue && !error && <Card><div style={{ color: T.muted }}>Loading…</div></Card>}
      {queue && (
        <>
          <h3 style={{ fontSize: "1rem", fontWeight: 700, margin: "0.5rem 0 0.6rem" }}>Instructor applications ({queue.counts.instructorApplications})</h3>
          {queue.instructorApplications.length === 0 && <Card><span style={{ color: T.muted }}>No applications are waiting.</span></Card>}
          <div style={{ display: "grid", gap: 10, marginBottom: "1.5rem" }}>
            {queue.instructorApplications.map((i) => (
              <Card key={i.id} pad="1rem 1.2rem" style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{i.name} <Badge>pending</Badge></div>
                  <div style={{ fontSize: "0.78rem", color: T.muted }}>{i.email}{i.college ? ` · ${i.college}` : ""}{i.expertise ? ` · ${i.expertise}` : ""}</div>
                  <div style={{ fontSize: "0.72rem", color: T.muted }}>Applied {fmtDate(i.appliedAt)}</div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <Btn small disabled={busy} onClick={() => run(() => approveInstructor(i.id), "Instructor approved")}>Approve</Btn>
                  <Btn small variant="danger" disabled={busy} onClick={() => run(() => rejectInstructor(i.id), "Application rejected")}>Reject</Btn>
                </div>
              </Card>
            ))}
          </div>

          <h3 style={{ fontSize: "1rem", fontWeight: 700, margin: "0.5rem 0 0.6rem" }}>Suspended courses ({queue.counts.suspendedCourses})</h3>
          {queue.suspendedCourses.length === 0 && <Card><span style={{ color: T.muted }}>No suspended courses.</span></Card>}
          <div style={{ display: "grid", gap: 10 }}>
            {queue.suspendedCourses.map((c) => (
              <Card key={c.id} pad="1rem 1.2rem" style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{c.title} <Badge>suspended</Badge></div>
                  <div style={{ fontSize: "0.78rem", color: T.muted }}>{c.instructor}{c.instructorEmail ? ` · ${c.instructorEmail}` : ""}</div>
                  <div style={{ fontSize: "0.8rem", marginTop: 4 }}>Reason: {c.reason || "not recorded"}</div>
                </div>
                <Btn small disabled={busy} onClick={() => run(() => restoreCourse(c.id, "Restored from the review queue"), "Suspension lifted")}>Restore</Btn>
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  );
}
