import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Card, Badge, Message, Empty } from "../instructor/ui";
import { C, errorText, fmtDateTime, fmtClock } from "../instructor/theme";
import { getStudentExamHistory } from "../../services/examService";

// Previous attempts at one examination. Scores appear only when the instructor allows them.
export default function ExamHistory() {
  const { examId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    getStudentExamHistory(examId).then((r) => { if (alive) setData(r); }).catch((err) => alive && setError(errorText(err, "Could not load history")));
    return () => { alive = false; };
  }, [examId]);

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <Link to="/student/exams" style={{ color: C.muted, fontSize: "0.85rem", textDecoration: "none" }}>← Examinations</Link>
      <h1 style={{ fontSize: "1.5rem", fontWeight: 800 }}>{data?.examTitle || "Attempt history"}</h1>
      <Message type="error" text={error} />
      {data && data.attempts.length === 0 && <Empty>You have not attempted this examination yet.</Empty>}
      {data && data.attempts.map((a) => (
        <Card key={a.id}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <div>
              <strong>Attempt {a.attemptNumber}</strong>
              <div style={{ color: C.muted, fontSize: "0.82rem", marginTop: 3 }}>
                {a.submittedAt ? `Submitted ${fmtDateTime(a.submittedAt)}` : `Started ${fmtDateTime(a.startedAt)}`}
                {a.timeTakenSeconds ? ` · took ${fmtClock(a.timeTakenSeconds)}` : ""}
                {a.status === "expired" ? " · time ran out" : ""}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              {a.score !== undefined ? (
                <>
                  <span>{a.score} / {a.totalMarks} ({a.percentage}%)</span>
                  <Badge tone={a.passed ? "live" : "danger"}>{a.passed ? "Passed" : "Not passed"}</Badge>
                </>
              ) : <span style={{ color: C.muted, fontSize: "0.85rem" }}>{a.status === "in_progress" ? "In progress" : "Score hidden"}</span>}
              {a.status === "in_progress" ? (
                <Link to={`/student/attempts/${a.id}`} style={{ color: C.primary }}>Resume →</Link>
              ) : (
                <Link to={`/student/attempts/${a.id}`} style={{ color: C.primary }}>View →</Link>
              )}
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
