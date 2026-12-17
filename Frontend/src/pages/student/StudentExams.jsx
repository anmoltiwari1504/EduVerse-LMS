import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Card, Button, Message, Badge, Empty } from "../instructor/ui";
import { C, errorText, fmtDateTime } from "../instructor/theme";
import { listStudentExams, getStudentExam, startStudentExam } from "../../services/examService";

const WINDOW_TONE = { open: "live", upcoming: "neutral", closed: "draft" };
const WINDOW_LABEL = { open: "Open now", upcoming: "Not started", closed: "Closed" };

// Exams for the courses the student is enrolled in. Starting an attempt is checked again on the server.
export default function StudentExams() {
  const navigate = useNavigate();
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: "error", text: "" });
  const [detail, setDetail] = useState(null); // exam shown on the start screen
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => listStudentExams()
    .then((r) => setExams(r.exams || []))
    .catch((err) => setMessage({ type: "error", text: errorText(err, "Could not load examinations") }))
    .finally(() => setLoading(false)), []);
  useEffect(() => { load(); }, [load]);

  const openDetail = async (exam) => {
    setMessage({ type: "error", text: "" });
    try { const r = await getStudentExam(exam.id); setDetail(r.exam); } catch (err) { setMessage({ type: "error", text: errorText(err) }); }
  };

  const start = async (exam) => {
    setBusy(true); setMessage({ type: "error", text: "" });
    try {
      const r = await startStudentExam(exam.id);
      navigate(`/student/attempts/${r.attempt.id}`);
    } catch (err) {
      setMessage({ type: "error", text: errorText(err, "Could not start the examination") });
      setBusy(false);
      load();
    }
  };

  // group by course, keeping the server's order inside each course
  const groups = exams.reduce((m, e) => { (m[e.courseTitle || "Course"] ||= []).push(e); return m; }, {});

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <div>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 800 }}>Examinations</h1>
        <p style={{ color: C.muted, fontSize: "0.9rem" }}>Timed tests for your courses. Your answers are saved as you go.</p>
      </div>
      <Message type={message.type} text={message.text} />

      {detail && (
        <Card style={{ borderColor: C.primary }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div>
              <h2 style={{ fontSize: "1.2rem", fontWeight: 700 }}>{detail.title}</h2>
              <div style={{ color: C.muted, fontSize: "0.88rem", marginTop: 4 }}>
                {detail.durationMinutes} minutes · {detail.totalMarks} marks · pass at {detail.passingMarks} · {detail.questionCount} questions
              </div>
              <div style={{ color: C.muted, fontSize: "0.85rem", marginTop: 4 }}>
                {detail.attemptsLeft} of {detail.maxAttempts} attempt{detail.maxAttempts === 1 ? "" : "s"} left · closes {fmtDateTime(detail.endsAt)}
              </div>
            </div>
            <Button variant="ghost" onClick={() => setDetail(null)}>Close</Button>
          </div>
          {detail.instructions && <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.6, marginTop: 12 }}>{detail.instructions}</p>}
          <ul style={{ color: C.muted, fontSize: "0.85rem", lineHeight: 1.7, marginTop: 12, paddingLeft: 18 }}>
            <li>The timer starts when you begin and cannot be paused.</li>
            <li>Your answers are saved automatically. If you refresh, you return to the same attempt.</li>
            {detail.negativeMarking.enabled && <li>Each wrong answer costs {detail.negativeMarking.penalty} mark{detail.negativeMarking.penalty === 1 ? "" : "s"}.</li>}
            {detail.randomizeQuestions && <li>Questions are shown in a random order.</li>}
            {detail.randomizeOptions && <li>Answer options are shown in a random order.</li>}
          </ul>
          <div style={{ marginTop: 14, display: "flex", gap: 8, flexWrap: "wrap" }}>
            {detail.inProgressAttemptId ? (
              <Link to={`/student/attempts/${detail.inProgressAttemptId}`} style={{ textDecoration: "none" }}><Button>Resume attempt</Button></Link>
            ) : (
              <Button disabled={!detail.canStart || busy} onClick={() => start(detail)}>{busy ? "Starting…" : "Start examination"}</Button>
            )}
            <Link to={`/student/exams/${detail.id}/attempts`} style={{ textDecoration: "none" }}><Button variant="ghost">Attempt history</Button></Link>
          </div>
        </Card>
      )}

      {loading && <p style={{ color: C.muted }}>Loading…</p>}
      {!loading && exams.length === 0 && <Empty>No examinations yet. They appear here when your instructor publishes them.</Empty>}

      {Object.entries(groups).map(([course, list]) => (
        <section key={course} style={{ display: "grid", gap: 10 }}>
          <h2 style={{ fontSize: "1rem", color: C.muted, fontWeight: 600 }}>{course}</h2>
          {list.map((e) => (
            <Card key={e.id}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div style={{ minWidth: 0, flex: "1 1 240px" }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <strong>{e.title}</strong>
                    <Badge tone={WINDOW_TONE[e.windowStatus]}>{WINDOW_LABEL[e.windowStatus]}</Badge>
                    {e.inProgressAttemptId && <Badge tone="live">In progress</Badge>}
                  </div>
                  <div style={{ color: C.muted, fontSize: "0.82rem", marginTop: 4 }}>
                    {e.durationMinutes} min · {e.totalMarks} marks · {e.attemptsUsed}/{e.maxAttempts} attempts used · closes {fmtDateTime(e.endsAt)}
                  </div>
                  {e.bestScore !== null && (
                    <div style={{ color: C.muted, fontSize: "0.82rem", marginTop: 4 }}>
                      Best: {e.bestScore} / {e.totalMarks} · <span style={{ color: e.bestPassed ? "#34d399" : "#f87171" }}>{e.bestPassed ? "Passed" : "Not passed"}</span>
                    </div>
                  )}
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "flex-start", flexWrap: "wrap" }}>
                  {e.inProgressAttemptId ? (
                    <Link to={`/student/attempts/${e.inProgressAttemptId}`} style={{ textDecoration: "none" }}><Button>Resume</Button></Link>
                  ) : e.canStart ? (
                    <Button onClick={() => openDetail(e)}>View &amp; start</Button>
                  ) : (
                    <Button variant="ghost" onClick={() => openDetail(e)}>Details</Button>
                  )}
                  {e.attemptsUsed > 0 && <Link to={`/student/exams/${e.id}/attempts`} style={{ textDecoration: "none" }}><Button variant="ghost">History</Button></Link>}
                </div>
              </div>
            </Card>
          ))}
        </section>
      ))}
    </div>
  );
}
