import { useEffect, useMemo, useState } from "react";
import { getInstructorAnalytics, listInstructorCourses } from "../../services/instructorService";
import { Card, Button, Field, Message, ProgressBar, Empty } from "./ui";
import { C, inputStyle, money, errorText } from "./theme";

const todayIso = () => new Date().toISOString().slice(0, 10);
const daysAgoIso = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

function Stat({ label, value, sub }) {
  return (
    <Card style={{ padding: "1rem 1.1rem" }}>
      <div style={{ color: C.muted, fontSize: "0.78rem", marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: "1.45rem", fontWeight: 800 }}>{value}</div>
      {sub && <div style={{ color: "#6b7280", fontSize: "0.74rem", marginTop: 4 }}>{sub}</div>}
    </Card>
  );
}

// simple bars drawn with CSS; the tallest bar sets the scale
function Bars({ series, pick, color, format }) {
  const max = Math.max(1, ...series.map(pick));
  const step = Math.max(1, Math.ceil(series.length / 15));
  return (
    <div role="img" aria-label="Bar chart" style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 160, overflowX: "auto" }}>
      {series.map((d, i) => (
        <div key={d.date} title={`${d.date}: ${format(pick(d))}`} style={{ flex: "1 0 8px", maxWidth: 28, display: "flex", flexDirection: "column", justifyContent: "flex-end", height: "100%" }}>
          <div style={{ height: `${(pick(d) / max) * 100}%`, minHeight: pick(d) > 0 ? 3 : 0, background: color, borderRadius: "4px 4px 0 0" }} />
          {i % step === 0 && <span style={{ fontSize: "0.6rem", color: "#6b7280", marginTop: 4, whiteSpace: "nowrap" }}>{d.date.slice(5)}</span>}
        </div>
      ))}
    </div>
  );
}

export default function InstructorAnalytics() {
  const [from, setFrom] = useState(daysAgoIso(29));
  const [to, setTo] = useState(todayIso());
  const [courseId, setCourseId] = useState("");
  const [courses, setCourses] = useState([]);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    listInstructorCourses({ limit: 100 }).then((r) => setCourses(r.courses || [])).catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true;
    getInstructorAnalytics({ from, to, courseId })
      .then((r) => { if (alive) { setData(r); setError(""); } })
      .catch((err) => { if (alive) setError(errorText(err, "Could not load analytics")); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [from, to, courseId]);

  const presets = [["7 days", 6], ["30 days", 29], ["90 days", 89]];
  const totalsInRange = useMemo(() => (data ? data.series.reduce((n, d) => n + d.enrollments, 0) : 0), [data]);

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <div>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 800 }}>Analytics</h1>
        <p style={{ color: C.muted, fontSize: "0.88rem" }}>Enrollments, revenue and student engagement. Dates are in UTC.</p>
      </div>

      <Card style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,180px),1fr))", gap: "0.9rem", alignItems: "end" }}>
        <Field label="From"><input type="date" aria-label="From date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} style={inputStyle} /></Field>
        <Field label="To"><input type="date" aria-label="To date" value={to} min={from} max={todayIso()} onChange={(e) => setTo(e.target.value)} style={inputStyle} /></Field>
        <Field label="Course">
          <select aria-label="Analytics course" value={courseId} onChange={(e) => setCourseId(e.target.value)} style={inputStyle}>
            <option value="">All my courses</option>
            {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
          </select>
        </Field>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {presets.map(([label, days]) => (
            <Button key={label} variant="ghost" onClick={() => { setFrom(daysAgoIso(days)); setTo(todayIso()); }}>{label}</Button>
          ))}
        </div>
      </Card>

      <Message text={error} />
      {!data && loading && <p style={{ color: C.muted }}>Loading analytics…</p>}

      {data && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,170px),1fr))", gap: "0.8rem" }}>
            <Stat label="Enrollments in range" value={data.summary.enrollmentsInRange} sub={`${totalsInRange} new students in the chart`} />
            <Stat label="Revenue in range" value={money(data.summary.revenueInRange)} sub={`All time: ${money(data.summary.revenueTotal)}`} />
            <Stat label="Total students" value={data.summary.totalStudents} />
            <Stat label="Active learners in range" value={data.summary.activeLearnersInRange} sub="Opened a course in the range" />
            <Stat label="Completion rate" value={`${data.summary.completionRate}%`} sub="Students who finished every lecture" />
            <Stat label="Average progress" value={`${data.summary.avgProgress}%`} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,380px),1fr))", gap: "1rem" }}>
            <Card>
              <div style={{ fontWeight: 700 }}>Enrollments per day</div>
              <div style={{ color: C.muted, fontSize: "0.76rem", marginBottom: 12 }}>{data.range.from} to {data.range.to}</div>
              {data.series.some((d) => d.enrollments > 0) ? <Bars series={data.series} pick={(d) => d.enrollments} color="linear-gradient(180deg,#818cf8,#7c3aed)" format={(v) => `${v} enrolled`} /> : <Empty>No enrollments in this range.</Empty>}
            </Card>
            <Card>
              <div style={{ fontWeight: 700 }}>Revenue per day</div>
              <div style={{ color: C.muted, fontSize: "0.76rem", marginBottom: 12 }}>Paid enrollments, in rupees</div>
              {data.series.some((d) => d.revenue > 0) ? <Bars series={data.series} pick={(d) => d.revenue} color="linear-gradient(180deg,#34d399,#059669)" format={(v) => money(v)} /> : <Empty>No revenue in this range.</Empty>}
            </Card>
          </div>

          <Card>
            <div style={{ fontWeight: 700, marginBottom: 12 }}>Course performance</div>
            {data.perCourse.length === 0 ? <Empty>You have no courses yet.</Empty> : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem", minWidth: 680 }}>
                  <thead>
                    <tr style={{ color: C.muted, textAlign: "left", borderBottom: `1px solid ${C.border}` }}>
                      {["Course", "Students", "Enrolled (range)", "Revenue", "Completion", "Avg progress", "Rating"].map((h) => <th key={h} style={{ padding: "0.6rem 0.5rem", fontWeight: 600 }}>{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {data.perCourse.map((c) => (
                      <tr key={c.id} style={{ borderBottom: `1px solid ${C.border}` }}>
                        <td style={{ padding: "0.7rem 0.5rem" }}>{c.title} {!c.isPublished && <span style={{ color: C.amber, fontSize: "0.72rem" }}>(draft)</span>}</td>
                        <td style={{ padding: "0.7rem 0.5rem" }}>{c.students}</td>
                        <td style={{ padding: "0.7rem 0.5rem" }}>{c.enrollmentsInRange}</td>
                        <td style={{ padding: "0.7rem 0.5rem" }}>{money(c.revenue)} <span style={{ color: "#6b7280", fontSize: "0.72rem" }}>({money(c.revenueInRange)} in range)</span></td>
                        <td style={{ padding: "0.7rem 0.5rem" }}>{c.completionRate}%</td>
                        <td style={{ padding: "0.7rem 0.5rem", minWidth: 120 }}><ProgressBar value={c.avgProgress} /></td>
                        <td style={{ padding: "0.7rem 0.5rem" }}>{c.ratingsCount ? `★ ${Number(c.rating).toFixed(1)} (${c.ratingsCount})` : "—"}</td>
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
