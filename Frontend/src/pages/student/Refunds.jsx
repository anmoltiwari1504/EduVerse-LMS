import { useEffect, useState } from "react";
import { listEligibleEnrollments, listMyRefunds, requestRefund } from "../../services/refundService";

// Student refund REQUESTS. Submitting creates a request for the EduVerse team to review. Nothing is refunded here.
const C = { text: "#f1f0ff", muted: "#8b87a8", border: "rgba(255,255,255,0.08)", card: "rgba(255,255,255,0.035)", red: "#ef4444", green: "#22c55e" };
const input = {
  width: "100%", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 10,
  color: C.text, fontFamily: "inherit", fontSize: "0.9rem", padding: "0.6rem 0.8rem", outline: "none", resize: "vertical",
};
const btn = {
  padding: "0.55rem 1.1rem", borderRadius: 10, fontFamily: "inherit", fontSize: "0.86rem", fontWeight: 600, cursor: "pointer",
  border: "none", background: "linear-gradient(135deg,#4f46e5,#7c3aed)", color: "#fff",
};
const STATUS = { requested: ["Waiting for review", "#f59e0b"], approved: ["Approved", "#22c55e"], rejected: ["Not approved", "#ef4444"] };
const errText = (e, fallback) => e?.response?.data?.message || fallback;

export default function StudentRefunds() {
  const [eligible, setEligible] = useState([]);
  const [mine, setMine] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [openId, setOpenId] = useState(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    Promise.all([listEligibleEnrollments(), listMyRefunds({ limit: 50 })])
      .then(([e, m]) => { if (!alive) return; setEligible(e.enrollments || []); setMine(m.refunds || []); setError(""); })
      .catch((err) => { if (alive) setError(errText(err, "Could not load your refund information")); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [refresh]);

  const submit = async (e, enrollmentId) => {
    e.preventDefault();
    if (reason.trim().length < 10) return setFormError("Explain the reason in at least 10 characters");
    setSaving(true); setFormError("");
    try {
      await requestRefund({ enrollmentId, reason: reason.trim() });
      setNotice("Your request was sent. The EduVerse team will review it and tell you the decision.");
      setOpenId(null); setReason("");
      setRefresh((n) => n + 1);
    } catch (err) {
      setFormError(errText(err, "The request could not be sent"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <h1 style={{ fontSize: "clamp(1.5rem,3.5vw,2rem)", fontWeight: 800, letterSpacing: "-0.02em", color: C.text }}>Refunds</h1>
      <p style={{ color: C.muted, fontSize: "0.9rem", margin: "6px 0 18px", lineHeight: 1.6 }}>
        A refund request is only a request. The EduVerse team reviews it against the policy and makes the decision. Sending a request does not refund anything by itself.
      </p>

      {notice && <div role="status" style={{ color: "#86efac", background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.3)", borderRadius: 10, padding: "0.6rem 0.9rem", fontSize: "0.85rem", marginBottom: 14 }}>{notice}</div>}
      {loading && <p role="status" style={{ color: C.muted }}>Loading your enrolments…</p>}
      {error && <p role="alert" style={{ color: C.red }}>{error}</p>}

      {!loading && !error && (
        <>
          <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: C.text, margin: "0 0 10px" }}>Paid enrolments</h2>
          {eligible.length === 0 && <p style={{ color: C.muted, fontSize: "0.9rem" }}>You have no paid enrolments to ask about.</p>}
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", marginBottom: 26 }}>
            {eligible.map((en) => (
              <article key={en.enrollmentId} aria-label={`Enrolment in ${en.course.title}`} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: "1.1rem" }}>
                <div style={{ fontWeight: 700, color: C.text, overflowWrap: "anywhere" }}>{en.course.title}</div>
                <div style={{ color: C.muted, fontSize: "0.8rem", marginTop: 3 }}>
                  Paid ₹{Number(en.amount).toLocaleString("en-IN")} · bought {new Date(en.purchasedAt).toLocaleDateString("en-IN")} · {en.progressPercent}% of lectures done
                </div>
                <ul style={{ listStyle: "none", padding: 0, margin: "12px 0", display: "flex", flexDirection: "column", gap: 6 }}>
                  {en.checks.map((c) => (
                    <li key={c.label} style={{ fontSize: "0.84rem", color: c.pass ? C.text : C.red }}>
                      <span aria-hidden="true">{c.pass ? "✓ " : "✗ "}</span>{c.label}
                    </li>
                  ))}
                </ul>
                {en.eligible ? (
                  openId === en.enrollmentId ? (
                    <form onSubmit={(e) => submit(e, en.enrollmentId)} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      <label>
                        <span style={{ display: "block", fontSize: "0.8rem", color: C.muted, marginBottom: 5 }}>Why are you asking for a refund?</span>
                        <textarea style={input} rows={4} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
                      </label>
                      {formError && <div role="alert" style={{ color: C.red, fontSize: "0.84rem" }}>{formError}</div>}
                      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
                        <button type="button" onClick={() => { setOpenId(null); setFormError(""); }} style={{ ...btn, background: "transparent", border: "1px solid rgba(255,255,255,0.14)", color: C.muted }}>Cancel</button>
                        <button type="submit" style={btn} disabled={saving}>{saving ? "Sending…" : "Send request"}</button>
                      </div>
                    </form>
                  ) : (
                    <button type="button" style={btn} onClick={() => { setOpenId(en.enrollmentId); setReason(""); setFormError(""); setNotice(""); }}>Request a refund</button>
                  )
                ) : (
                  <p style={{ color: C.muted, fontSize: "0.82rem" }}>Not eligible under the current policy.</p>
                )}
              </article>
            ))}
          </div>

          <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: C.text, margin: "0 0 10px" }}>Your requests</h2>
          {mine.length === 0 && <p style={{ color: C.muted, fontSize: "0.9rem" }}>You have not sent any refund requests.</p>}
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 10 }}>
            {mine.map((r) => {
              const [label, color] = STATUS[r.status] || [r.status, C.muted];
              return (
                <li key={r.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: "0.9rem 1rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                    <span style={{ fontWeight: 600, color: C.text }}>{r.course?.title || "Course"} · ₹{Number(r.amount).toLocaleString("en-IN")}</span>
                    <span style={{ color, fontSize: "0.8rem", fontWeight: 600 }}>{label}</span>
                  </div>
                  <div style={{ color: C.muted, fontSize: "0.8rem", marginTop: 4 }}>Requested {new Date(r.createdAt).toLocaleDateString("en-IN")} · {r.statusNote}</div>
                  {r.decisionNote && <div style={{ color: C.text, fontSize: "0.84rem", marginTop: 6 }}>Team note: {r.decisionNote}</div>}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
