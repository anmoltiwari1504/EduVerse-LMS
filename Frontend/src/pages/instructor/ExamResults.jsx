import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Card, Button, Message, Badge, Empty, Pager, ProgressBar } from "./ui";
import { C, inputStyle, errorText, fmtDateTime, fmtClock } from "./theme";
import { getExamAnalytics, listExamAttempts, downloadExamCsv } from "../../services/examService";

const Stat = ({ label, value, sub }) => (
  <Card style={{ padding: "1rem" }}>
    <div style={{ color: C.muted, fontSize: "0.78rem" }}>{label}</div>
    <div style={{ fontSize: "1.35rem", fontWeight: 800, marginTop: 4 }}>{value}</div>
    {sub && <div style={{ color: C.muted, fontSize: "0.76rem", marginTop: 2 }}>{sub}</div>}
  </Card>
);

// Results for one examination: summary, question-wise performance, students and attempts, CSV export.
export default function ExamResults() {
  const { examId } = useParams();
  const [analytics, setAnalytics] = useState(null);
  const [attempts, setAttempts] = useState({ attempts: [], page: 1, pages: 1 });
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState({ type: "error", text: "" });

  useEffect(() => {
    let alive = true;
    getExamAnalytics(examId).then((r) => { if (alive) setAnalytics(r); })
      .catch((err) => alive && setMessage({ type: "error", text: errorText(err, "Could not load results") }));
    return () => { alive = false; };
  }, [examId]);

  const loadAttempts = useCallback(() => listExamAttempts(examId, { status, page, limit: 20 })
    .then(setAttempts).catch((err) => setMessage({ type: "error", text: errorText(err) })), [examId, status, page]);
  useEffect(() => { loadAttempts(); }, [loadAttempts]);

  const exportCsv = async () => {
    try { await downloadExamCsv(examId); } catch (err) { setMessage({ type: "error", text: errorText(err, "Export failed") }); }
  };

  const s = analytics?.summary;
  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <div>
          <Link to="/instructor/exams" style={{ color: C.muted, fontSize: "0.85rem", textDecoration: "none" }}>← Examinations</Link>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 800, marginTop: 4 }}>{analytics?.exam.title || "Results"}</h1>
          {analytics && <p style={{ color: C.muted, fontSize: "0.88rem" }}>{analytics.exam.totalMarks} marks · pass at {analytics.exam.passingMarks}</p>}
        </div>
        <Button variant="ghost" onClick={exportCsv}>Export CSV</Button>
      </div>
      <Message type={message.type} text={message.text} />

      {s && (
        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
          <Stat label="Finished attempts" value={s.attempts} sub={`${s.students} student${s.students === 1 ? "" : "s"}`} />
          <Stat label="Average score" value={`${s.averagePercentage}%`} />
          <Stat label="Highest / lowest" value={s.attempts ? `${s.highestScore} / ${s.lowestScore}` : "—"} />
          <Stat label="Pass rate" value={`${s.passRate}%`} />
        </div>
      )}

      {analytics && (
        <Card>
          <h2 style={{ fontSize: "1rem", marginBottom: 10 }}>Question-wise performance</h2>
          {analytics.questionStats.length === 0 ? <Empty>No finished attempts yet.</Empty> : analytics.questionStats.map((q) => (
            <div key={String(q.questionId)} style={{ padding: "0.7rem 0", borderTop: `1px solid ${C.border}` }}>
              <div style={{ fontSize: "0.9rem", marginBottom: 6, overflowWrap: "anywhere" }}>{q.prompt}</div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: "0.8rem", color: C.muted, flexWrap: "wrap" }}>
                <Badge tone="live">{q.correctRate}% correct</Badge>
                <span>{q.wrong} wrong</span><span>{q.unanswered} unanswered</span><span>{q.correct + q.wrong + q.unanswered} responses</span>
              </div>
              <div style={{ marginTop: 6 }}><ProgressBar value={q.correctRate} /></div>
            </div>
          ))}
        </Card>
      )}

      {analytics && (
        <Card>
          <h2 style={{ fontSize: "1rem", marginBottom: 10 }}>Students (best attempt)</h2>
          {analytics.students.length === 0 ? <Empty>No students have finished this examination.</Empty> : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.88rem" }}>
                <thead><tr style={{ textAlign: "left", color: C.muted }}>
                  <th style={{ padding: "0.5rem" }}>Student</th><th>Attempts</th><th>Best score</th><th>%</th><th>Result</th><th>Last submitted</th>
                </tr></thead>
                <tbody>
                  {analytics.students.map((st) => (
                    <tr key={String(st.studentId)} style={{ borderTop: `1px solid ${C.border}` }}>
                      <td style={{ padding: "0.6rem 0.5rem" }}><div>{st.name}</div><div style={{ color: C.muted, fontSize: "0.78rem" }}>{st.email}</div></td>
                      <td>{st.attempts}</td><td>{st.bestScore}</td><td>{st.bestPercentage}%</td>
                      <td><Badge tone={st.passed ? "live" : "danger"}>{st.passed ? "Pass" : "Fail"}</Badge></td>
                      <td style={{ color: C.muted }}>{fmtDateTime(st.lastSubmittedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <Card>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
          <h2 style={{ fontSize: "1rem" }}>Attempts</h2>
          <select style={{ ...inputStyle, width: "auto" }} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Attempt status">
            <option value="all">All</option><option value="submitted">Submitted</option><option value="expired">Expired (time ran out)</option>
          </select>
        </div>
        {attempts.attempts.length === 0 ? <Empty>No attempts match.</Empty> : (
          <div style={{ display: "grid", gap: 8 }}>
            {attempts.attempts.map((a) => (
              <Link key={a.id} to={`/instructor/attempts/${a.id}`} style={{ textDecoration: "none", color: C.text, border: `1px solid ${C.border}`, borderRadius: 10, padding: "0.7rem 0.9rem", display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                <span><strong>{a.studentName}</strong> <span style={{ color: C.muted, fontSize: "0.8rem" }}>· attempt {a.attemptNumber}</span></span>
                <span style={{ color: C.muted, fontSize: "0.85rem" }}>
                  {a.status === "expired" ? "Time ran out · " : ""}{a.score ?? "—"} / {a.totalMarks} ({a.percentage ?? "—"}%) · {a.timeTakenSeconds ? fmtClock(a.timeTakenSeconds) : "—"} · {fmtDateTime(a.submittedAt || a.startedAt)}
                </span>
              </Link>
            ))}
          </div>
        )}
        <Pager page={attempts.page} pages={attempts.pages} onChange={setPage} />
      </Card>
    </div>
  );
}
