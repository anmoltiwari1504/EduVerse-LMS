import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, StatCard, Btn, Badge, T } from "./ui";
import { getDashboard } from "../../services/studentService";

// assignment status from the API -> badge label + colour
const ASSIGNMENT_BADGE = {
  pending: { label: "Pending", kind: "pending" },
  submitted: { label: "Submitted", kind: "completed" },
  graded: { label: "Submitted", kind: "completed" },
  missed: { label: "Missed", kind: "cancelled" },
};

export function ProgressBar({ value = 0 }) {
  return (
    <div style={{ height: 6, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
      <div style={{ width: `${Math.min(100, Math.max(0, value))}%`, height: "100%", borderRadius: 999, background: T.grad, boxShadow: "0 0 10px rgba(99,102,241,0.5)" }} />
    </div>
  );
}

export default function StudentDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let mounted = true;
    getDashboard()
      .then((res) => {
        if (mounted && res?.success) setData(res);
      })
      .catch((err) => {
        console.error("Dashboard fetch error:", err);
        if (mounted) setFailed(true);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, []);

  const studentName = data?.student?.firstname || (() => {
    try {
      const u = JSON.parse(localStorage.getItem("user") || "{}");
      return u.firstname || "Student";
    } catch {
      return "Student";
    }
  })();

  const streak = data?.streak ?? 0;
  const highlight = data?.highlight;
  const s = data?.stats;

  const statCards = [
    { label: "Enrolled Courses", value: String(s?.enrolledCourses?.value ?? 0), delta: `+${s?.enrolledCourses?.change ?? 0} this mo`, up: true, icon: "📚" },
    { label: "Hours Learned", value: `${s?.hoursLearned?.value ?? 0}h`, delta: `+${s?.hoursLearned?.change ?? 0}h`, up: true, icon: "⏱" },
    { label: "Completed Lessons", value: String(s?.completedLessons?.value ?? 0), delta: `+${s?.completedLessons?.change ?? 0}`, up: true, icon: "✅" },
    { label: "Certificates", value: String(s?.certificates?.value ?? 0), delta: `+${s?.certificates?.change ?? 0}`, up: true, icon: "🏅" },
  ];

  const inProgress = data?.continueLearning ?? [];
  const weeklyStudy = (data?.weeklyStudy ?? []).map((w) => ({ d: w.day, v: w.hours, isToday: w.isToday }));
  const maxWeekly = Math.max(...weeklyStudy.map((b) => b.v), 1);
  const upcomingList = (data?.upcoming ?? []).map((u) => ({
    text: `${u.title} (${u.course})`,
    time: new Date(u.dueDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
    dot: "#f59e0b",
  }));
  const assignmentsList = data?.assignments ?? [];

  return (
    <>
      <div className="rs-st-hero" style={{
        borderRadius: 20, padding: "2.2rem 2rem", marginBottom: "1.4rem", position: "relative", overflow: "hidden",
        background: "radial-gradient(ellipse 80% 90% at 20% 0%,rgba(79,70,229,0.28),transparent 65%),rgba(255,255,255,0.035)",
        border: `1px solid ${T.border}`,
      }}>
        <div style={{ position: "absolute", right: -60, top: -80, width: 280, height: 280, borderRadius: "50%", background: "rgba(124,58,237,0.18)", filter: "blur(70px)", animation: "float 8s ease-in-out infinite" }} />
        <div style={{ position: "relative" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", padding: "0.35rem 0.9rem", borderRadius: 50, border: "1px solid rgba(129,140,248,0.3)", background: "rgba(79,70,229,0.1)", color: T.accentSoft, fontSize: "0.78rem", fontWeight: 500, marginBottom: "1rem" }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: T.accent, animation: "pulse 2s infinite", display: "inline-block" }} />
            {streak > 0 ? `${streak}-day learning streak` : "No streak yet — start learning today"}
          </div>
          <h1 style={{ fontSize: "clamp(1.7rem,4vw,2.6rem)", fontWeight: 900, lineHeight: 1.12, letterSpacing: "-0.02em" }}>
            Welcome back,{" "}
            <span style={{ background: "linear-gradient(135deg,#818cf8 0%,#c084fc 50%,#f472b6 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              {studentName}
            </span>
          </h1>
          <p style={{ color: T.muted, margin: "0.6rem 0 1.4rem", fontSize: "0.98rem", lineHeight: 1.7, maxWidth: 520 }}>
            {highlight
              ? `You're ${highlight.progress}% through ${highlight.title}. Pick up where you left off and keep building.`
              : "Ready to accelerate your tech career? Continue learning your enrolled courses or discover new ones."}
          </p>
          <div style={{ display: "flex", gap: "0.8rem", flexWrap: "wrap" }}>
            <Link to="/student/courses" style={{ textDecoration: "none" }}><Btn style={{ padding: "0.7rem 1.6rem", fontSize: "0.92rem", fontWeight: 600 }}>Continue Learning →</Btn></Link>
            <Link to="/courses" style={{ textDecoration: "none" }}><Btn variant="ghost" style={{ padding: "0.7rem 1.6rem", fontSize: "0.92rem", fontWeight: 600 }}>Explore Courses</Btn></Link>
          </div>
        </div>
      </div>

      {failed && (
        <div style={{ color: T.red, fontSize: "0.85rem", marginBottom: "1rem" }}>
          Couldn't load your dashboard right now. Please refresh to try again.
        </div>
      )}

      <div className="adm-grid-4" style={{ marginBottom: "1rem" }}>
        {statCards.map((st) => <StatCard key={st.label} {...st} />)}
      </div>

      <div className="adm-grid-2" style={{ marginBottom: "1rem" }}>
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1.1rem" }}>
            <div style={{ fontWeight: 700 }}>Continue learning</div>
            <Link to="/student/courses" style={{ color: T.accentSoft, fontSize: "0.8rem", textDecoration: "none" }}>View all →</Link>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
            {loading ? null : inProgress.length === 0 ? (
              <div style={{ color: T.muted, fontSize: "0.88rem", padding: "1rem 0" }}>
                No active courses right now. <Link to="/courses" style={{ color: T.accentSoft }}>Browse catalogue →</Link>
              </div>
            ) : inProgress.map((c) => (
              <div key={c.courseId || c.id}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 8, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{c.title}</div>
                    <div style={{ color: T.muted, fontSize: "0.76rem" }}>
                      Next: {c.nextLesson?.title || "—"} · {c.completedLessons} / {c.totalLessons} lessons
                    </div>
                  </div>
                  <Link to={`/course/${c.slug}/learn`} style={{ textDecoration: "none" }}><Btn small variant="ghost">Resume</Btn></Link>
                </div>
                <ProgressBar value={c.progress} />
                <div style={{ textAlign: "right", color: T.accentSoft, fontSize: "0.72rem", marginTop: 4 }}>{c.progress}%</div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <div style={{ fontWeight: 700, marginBottom: "1.1rem" }}>Upcoming</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {upcomingList.map((a, i) => (
              <div key={i} style={{ display: "flex", gap: 12 }}>
                <span style={{ width: 9, height: 9, borderRadius: "50%", background: a.dot || "#818cf8", marginTop: 6, flexShrink: 0, boxShadow: `0 0 10px ${a.dot || "#818cf8"}88` }} />
                <div>
                  <div style={{ fontSize: "0.86rem", lineHeight: 1.4 }}>{a.text}</div>
                  <div style={{ fontSize: "0.72rem", color: T.muted }}>{a.time}</div>
                </div>
              </div>
            ))}
            {!loading && !upcomingList.length && (
              <div style={{ color: T.muted, fontSize: "0.85rem" }}>No upcoming assignments.</div>
            )}
          </div>
        </Card>
      </div>

      <div className="adm-grid-eq">
        <Card>
          <div style={{ fontWeight: 700 }}>Weekly study time</div>
          <div style={{ color: T.muted, fontSize: "0.8rem", marginBottom: "1.2rem" }}>Hours this week</div>
          <div className="rs-st-bars" style={{ display: "flex", alignItems: "flex-end", gap: "0.8rem", height: 170 }}>
            {weeklyStudy.map((b) => (
              <div key={b.d} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, height: "100%", justifyContent: "flex-end" }}>
                <span style={{ fontSize: "0.7rem", color: T.muted }}>{b.v}h</span>
                <div style={{
                  width: "100%", maxWidth: 36, height: `${(b.v / maxWeekly) * 75}%`, minHeight: 4, borderRadius: "8px 8px 0 0", border: `1px solid ${T.borderHi}`, borderBottom: "none",
                  background: b.isToday ? T.grad : "linear-gradient(180deg,rgba(129,140,248,0.45),rgba(124,58,237,0.12))"
                }} />
                <span style={{ fontSize: "0.74rem", color: b.isToday ? T.accentSoft : T.muted, fontWeight: b.isToday ? 700 : 400 }}>{b.d}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
            <div style={{ fontWeight: 700 }}>Assignments</div>
            <Link to="/student/assignments" style={{ color: T.accentSoft, fontSize: "0.8rem", textDecoration: "none" }}>View all →</Link>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            {assignmentsList.slice(0, 4).map((a) => {
              const badge = ASSIGNMENT_BADGE[a.status] || { label: a.status, kind: "pending" };
              return (
                <div key={a.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: "0.88rem" }}>{a.title}</div>
                    <div style={{ color: T.muted, fontSize: "0.76rem" }}>
                      Due {new Date(a.dueDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </div>
                  </div>
                  <Badge kind={badge.kind}>{badge.label}</Badge>
                </div>
              );
            })}
            {!loading && !assignmentsList.length && (
              <div style={{ color: T.muted, fontSize: "0.85rem" }}>No assignments yet.</div>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
