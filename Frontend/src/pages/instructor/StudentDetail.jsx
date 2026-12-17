import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getInstructorStudent } from "../../services/instructorService";
import { Card, Badge, ProgressBar, Empty, Message } from "./ui";
import { C, fmtDate, fmtDateTime, fmtClock, errorText } from "./theme";

// One student's progress across the instructor's own courses.
export default function StudentDetail() {
  const { userId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    getInstructorStudent(userId)
      .then((r) => { if (alive) setData(r); })
      .catch((err) => { if (alive) setError(errorText(err, "Could not load this student")); });
    return () => { alive = false; };
  }, [userId]);

  if (error) return (
    <div style={{ display: "grid", gap: 12 }}>
      <Link to="/instructor/students" style={{ color: C.muted, fontSize: "0.82rem", textDecoration: "none" }}>← All students</Link>
      <Message text={error} />
    </div>
  );
  if (!data) return <p style={{ color: C.muted }}>Loading student…</p>;

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <div>
        <Link to="/instructor/students" style={{ color: C.muted, fontSize: "0.82rem", textDecoration: "none" }}>← All students</Link>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 800, marginTop: 4 }}>{data.student.name}</h1>
        <div style={{ color: C.muted, fontSize: "0.85rem", wordBreak: "break-all" }}>{data.student.email}{data.student.city ? ` · ${data.student.city}` : ""}</div>
      </div>

      <div style={{ display: "grid", gap: "1rem" }}>
        {data.courses.map((c) => (
          <Card key={c.enrollmentId}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 10 }}>
              <div>
                <strong>{c.course.title}</strong>
                <div style={{ color: C.muted, fontSize: "0.78rem" }}>Enrolled {fmtDate(c.enrolledAt)} · last active {c.lastAccessedAt ? fmtDateTime(c.lastAccessedAt) : "never"}</div>
              </div>
              <div style={{ minWidth: 180, flex: "0 1 260px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78rem", color: C.muted, marginBottom: 4 }}>
                  <span>{c.completedLessons}/{c.totalLessons} lessons</span><span>{c.progress}%</span>
                </div>
                <ProgressBar value={c.progress} />
              </div>
            </div>
            {c.status === "completed" && <Badge tone="live">Course completed</Badge>}
            {c.lectures.length === 0 ? <Empty>This course has no lectures yet.</Empty> : (
              <div style={{ marginTop: 10, display: "grid", gap: 6 }}>
                {c.lectures.map((l) => (
                  <div key={l.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", fontSize: "0.88rem", padding: "0.5rem 0", borderTop: `1px solid ${C.border}` }}>
                    <span style={{ color: l.completed ? "#34d399" : C.muted }}>{l.completed ? "✓" : "○"} {l.title}</span>
                    <span style={{ color: C.muted, fontSize: "0.76rem" }}>
                      {l.completed ? `Completed ${fmtDate(l.completedAt)}` : l.position > 0 ? `Stopped at ${fmtClock(l.position)}` : "Not started"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        ))}
      </div>

      <Card>
        <div style={{ fontWeight: 700, marginBottom: 10 }}>Assignment submissions</div>
        {data.submissions.length === 0 ? <Empty>No submissions yet.</Empty> : data.submissions.map((s) => (
          <div key={s.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", padding: "0.6rem 0", borderTop: `1px solid ${C.border}` }}>
            <div>
              <div style={{ fontSize: "0.9rem" }}>{s.assignment.title}</div>
              <div style={{ color: C.muted, fontSize: "0.76rem" }}>Submitted {fmtDateTime(s.submittedAt)}</div>
            </div>
            <div>{s.status === "graded" ? <Badge tone="live">{s.grade} / {s.assignment.maxScore}</Badge> : <Badge tone="draft">Awaiting grade</Badge>}</div>
          </div>
        ))}
      </Card>
    </div>
  );
}
