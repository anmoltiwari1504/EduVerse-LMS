import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Card, Badge, Message, Empty } from "./ui";
import { C, errorText, fmtDateTime, fmtClock } from "./theme";
import { getExamAttempt } from "../../services/examService";

// One student's attempt: the submitted answers next to the correct answers.
export default function AttemptDetail() {
  const { attemptId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    getExamAttempt(attemptId).then((r) => { if (alive) setData(r); }).catch((err) => alive && setError(errorText(err, "Attempt not found")));
    return () => { alive = false; };
  }, [attemptId]);

  if (error) return <Message type="error" text={error} />;
  if (!data) return <p style={{ color: C.muted }}>Loading attempt…</p>;
  const a = data.attempt;
  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <Link to={`/instructor/exams`} style={{ color: C.muted, fontSize: "0.85rem", textDecoration: "none" }}>← Examinations</Link>
      <div>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 800 }}>{a.studentName}</h1>
        <p style={{ color: C.muted, fontSize: "0.9rem" }}>{a.examTitle} · attempt {a.attemptNumber} · {a.studentEmail}</p>
      </div>
      <Card>
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: "0.9rem" }}>
          <span>Score: <strong>{a.score ?? "—"} / {a.totalMarks}</strong> ({a.percentage ?? "—"}%)</span>
          <span><Badge tone={a.passed ? "live" : "danger"}>{a.passed ? "Pass" : "Fail"}</Badge></span>
          <span>{a.correctCount} correct · {a.wrongCount} wrong · {a.unansweredCount} unanswered</span>
          <span>Time taken {fmtClock(a.timeTakenSeconds)}</span>
          <span style={{ color: C.muted }}>{a.status === "expired" ? "Time ran out" : "Submitted"} {fmtDateTime(a.submittedAt || a.startedAt)}</span>
        </div>
      </Card>
      {data.questions.length === 0 ? <Empty>No questions.</Empty> : data.questions.map((q, i) => (
        <Card key={String(q.id)}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <strong style={{ overflowWrap: "anywhere" }}>{i + 1}. {q.prompt}</strong>
            <Badge tone={q.outcome === "correct" ? "live" : q.outcome === "wrong" ? "danger" : "neutral"}>
              {q.outcome === "correct" ? "Correct" : q.outcome === "wrong" ? "Wrong" : "Unanswered"} · {q.awarded > 0 ? "+" : ""}{q.awarded}
            </Badge>
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            {q.options.map((o) => (
              <div key={String(o.id)} style={{ padding: "0.5rem 0.7rem", borderRadius: 8, fontSize: "0.9rem", border: `1px solid ${o.isCorrect ? "#34d399" : o.selected ? "#f87171" : C.border}`, background: o.isCorrect ? "rgba(52,211,153,0.08)" : "transparent" }}>
                {o.isCorrect ? "✓ " : ""}{o.selected ? "● " : "○ "}{o.text}{o.selected && !o.isCorrect ? "  (chosen)" : ""}
              </div>
            ))}
          </div>
          {q.markedForReview && <div style={{ color: C.muted, fontSize: "0.8rem", marginTop: 6 }}>Marked for review</div>}
          {q.explanation && <p style={{ color: C.muted, fontSize: "0.85rem", marginTop: 8 }}>{q.explanation}</p>}
        </Card>
      ))}
    </div>
  );
}
