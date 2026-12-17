import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getInstructorDashboard } from "../../services/instructorService";
import { Card, Button, Empty, Message } from "./ui";
import AnnouncementBanner from "../../components/AnnouncementBanner";
import { C, money, errorText, fmtDateTime } from "./theme";

const ACTIVITY_LABEL = { enrollment: "Enrolled", submission: "Submitted", completion: "Completed" };

// Revenue, students per course and recent student activity, all from the database.
export default function DashboardInsights() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    getInstructorDashboard()
      .then((r) => { if (alive) setData(r); })
      .catch((err) => { if (alive) setError(errorText(err, "Could not load your insights")); });
    return () => { alive = false; };
  }, []);

  if (error) return <Message text={error} />;
  if (!data) return <p style={{ color: C.muted, marginBottom: "1.5rem" }}>Loading insights…</p>;
  const t = data.totals;
  const maxStudents = Math.max(1, ...data.studentsPerCourse.map((c) => c.students));

  return (
    <div style={{ display: "grid", gap: "1rem", marginBottom: "2rem" }}>
      <AnnouncementBanner />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,160px),1fr))", gap: "1rem" }}>
        {[
          ["Total revenue", money(t.revenue)],
          ["Earnings", money(t.earnings)],
          ["Active enrollments", t.enrollments],
          ["Paid enrollments", t.paidEnrollments],
          ["Drafts", t.drafts],
        ].map(([label, value]) => (
          <Card key={label} className="id-card" style={{ padding: "1.1rem" }}>
            <div style={{ fontSize: "1.4rem", fontWeight: 800 }}>{value}</div>
            <div style={{ color: C.muted, fontSize: "0.8rem", marginTop: 4 }}>{label}</div>
          </Card>
        ))}
      </div>
      <p style={{ color: "#6b7280", fontSize: "0.76rem", marginTop: -6 }}>Earnings equal revenue because the platform takes no commission. Revenue uses the same rule as the admin dashboard.</p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,340px),1fr))", gap: "1rem" }}>
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <strong>Students per course</strong>
            <Link to="/instructor/analytics" style={{ color: "#a5b4fc", fontSize: "0.8rem", textDecoration: "none" }}>Analytics →</Link>
          </div>
          {data.studentsPerCourse.length === 0 ? <Empty>No courses yet.</Empty> : data.studentsPerCourse.map((c) => (
            <div key={c.id} style={{ marginBottom: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: "0.84rem", marginBottom: 4 }}>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.title}{!c.isPublished && <span style={{ color: C.amber, fontSize: "0.72rem" }}> (draft)</span>}</span>
                <span style={{ color: C.muted, whiteSpace: "nowrap" }}>{c.students} students · {money(c.revenue)}</span>
              </div>
              <div style={{ height: 6, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
                <div style={{ width: `${(c.students / maxStudents) * 100}%`, height: "100%", background: C.grad, borderRadius: 999 }} />
              </div>
            </div>
          ))}
        </Card>

        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <strong>Recent student activity</strong>
            <Link to="/instructor/students" style={{ color: "#a5b4fc", fontSize: "0.8rem", textDecoration: "none" }}>All students →</Link>
          </div>
          {data.recentActivity.length === 0 ? <Empty>Activity from your students will appear here.</Empty> : (
            <div style={{ display: "grid", gap: 10 }}>
              {data.recentActivity.map((a, i) => (
                <div key={`${a.type}-${i}`} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <span style={{ fontSize: "0.7rem", color: "#a5b4fc", background: "rgba(129,140,248,0.12)", padding: "0.2rem 0.5rem", borderRadius: 999, whiteSpace: "nowrap", marginTop: 2 }}>{ACTIVITY_LABEL[a.type] || a.type}</span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "0.86rem", lineHeight: 1.45 }}>{a.message}</div>
                    <div style={{ color: "#6b7280", fontSize: "0.72rem" }}>{fmtDateTime(a.at)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Link to="/instructor/courses/new" style={{ textDecoration: "none" }}><Button>Create a course</Button></Link>
        <Link to="/instructor/assignments" style={{ textDecoration: "none" }}><Button variant="ghost">Grade assignments</Button></Link>
        <Link to="/instructor/courses" style={{ textDecoration: "none" }}><Button variant="ghost">Manage courses</Button></Link>
      </div>
    </div>
  );
}
