import { useEffect, useState } from "react";
import { Card, Button, Field, Message, Empty } from "./ui";
import { C, inputStyle, errorText } from "./theme";
import { listInstructorCourses } from "../../services/instructorService";
import { getCourseExamAnalytics } from "../../services/examService";
import { Link } from "react-router-dom";

const isoDay = (d) => new Date(d).toISOString().slice(0, 10);
const presets = [7, 30, 90];

// Course-wise examination performance with a date range.
export default function ExamAnalytics() {
  const today = new Date();
  const [range, setRange] = useState({ from: isoDay(new Date(today - 29 * 864e5)), to: isoDay(today) });
  const [courseId, setCourseId] = useState("");
  const [courses, setCourses] = useState([]);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listInstructorCourses({ limit: 100 }).then((r) => setCourses(r.courses || [])).catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true;
    getCourseExamAnalytics({ from: range.from, to: range.to, courseId: courseId || undefined })
      .then((r) => { if (alive) { setData(r); setError(""); } })
      .catch((err) => { if (alive) setError(errorText(err, "Could not load analytics")); });
    return () => { alive = false; };
  }, [range, courseId]);

  const preset = (days) => setRange({ from: isoDay(new Date(today - (days - 1) * 864e5)), to: isoDay(today) });
  const max = Math.max(1, ...(data?.series || []).map((d) => d.attempts));

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <div>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 800 }}>Exam analytics</h1>
        <p style={{ color: C.muted, fontSize: "0.9rem" }}>Attempts, scores and pass rates across your examinations.</p>
      </div>
      <Message type="error" text={error} />
      <Card>
        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", alignItems: "end" }}>
          <Field label="From"><input type="date" style={inputStyle} value={range.from} max={range.to} onChange={(e) => setRange({ ...range, from: e.target.value })} /></Field>
          <Field label="To"><input type="date" style={inputStyle} value={range.to} min={range.from} onChange={(e) => setRange({ ...range, to: e.target.value })} /></Field>
          <Field label="Course">
            <select style={inputStyle} value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              <option value="">All courses</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
            </select>
          </Field>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {presets.map((d) => <Button key={d} variant="ghost" onClick={() => preset(d)}>{d} days</Button>)}
          </div>
        </div>
      </Card>

      {data && (
        <>
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
            <Card style={{ padding: "1rem" }}><div style={{ color: C.muted, fontSize: "0.78rem" }}>Attempts</div><div style={{ fontSize: "1.35rem", fontWeight: 800 }}>{data.summary.attempts}</div></Card>
            <Card style={{ padding: "1rem" }}><div style={{ color: C.muted, fontSize: "0.78rem" }}>Average score</div><div style={{ fontSize: "1.35rem", fontWeight: 800 }}>{data.summary.averagePercentage}%</div></Card>
            <Card style={{ padding: "1rem" }}><div style={{ color: C.muted, fontSize: "0.78rem" }}>Pass rate</div><div style={{ fontSize: "1.35rem", fontWeight: 800 }}>{data.summary.passRate}%</div></Card>
            <Card style={{ padding: "1rem" }}><div style={{ color: C.muted, fontSize: "0.78rem" }}>Students</div><div style={{ fontSize: "1.35rem", fontWeight: 800 }}>{data.summary.students}</div></Card>
          </div>

          <Card>
            <h2 style={{ fontSize: "1rem", marginBottom: 10 }}>Attempts per day</h2>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 120 }} role="img" aria-label="Attempts per day">
              {data.series.map((d) => (
                <div key={d.date} title={`${d.date}: ${d.attempts}`} style={{ flex: 1, minWidth: 3, height: `${(d.attempts / max) * 100}%`, minHeight: d.attempts ? 3 : 1, background: d.attempts ? "linear-gradient(180deg,#818cf8,#7c3aed)" : "rgba(255,255,255,0.06)", borderRadius: 3 }} />
              ))}
            </div>
            <div style={{ color: C.muted, fontSize: "0.76rem", marginTop: 6 }}>{data.range.from} to {data.range.to}</div>
          </Card>

          <Card>
            <h2 style={{ fontSize: "1rem", marginBottom: 10 }}>By examination</h2>
            {data.perExam.length === 0 ? <Empty>No examinations yet.</Empty> : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.88rem" }}>
                  <thead><tr style={{ textAlign: "left", color: C.muted }}>
                    <th style={{ padding: "0.5rem" }}>Exam</th><th>Attempts</th><th>Avg %</th><th>Pass rate</th><th>High / low</th><th></th>
                  </tr></thead>
                  <tbody>
                    {data.perExam.map((e) => (
                      <tr key={String(e.examId)} style={{ borderTop: `1px solid ${C.border}` }}>
                        <td style={{ padding: "0.6rem 0.5rem" }}><div>{e.title}</div><div style={{ color: C.muted, fontSize: "0.78rem" }}>{e.courseTitle}{e.status !== "published" ? ` · ${e.status}` : ""}</div></td>
                        <td>{e.attempts}</td><td>{e.averagePercentage}%</td><td>{e.passRate}%</td>
                        <td>{e.attempts ? `${e.highestScore} / ${e.lowestScore}` : "—"}</td>
                        <td><Link to={`/instructor/exams/${e.examId}/results`} style={{ color: C.primary }}>Details →</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
