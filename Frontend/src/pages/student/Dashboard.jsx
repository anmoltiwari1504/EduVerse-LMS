import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, StatCard, Btn, Badge, T } from "./ui";
import { getDashboard, getLearningSummary, getRecommendations } from "../../services/studentService";
import { listMyTickets } from "../../services/supportService";

const fmtTime = (sec = 0) => {
  const t = Math.max(0, Math.floor(sec));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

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

import AnnouncementBanner from "../../components/AnnouncementBanner";
import AiLearningPathCard from "../../components/ai/AiLearningPathCard";
import "../../styles/eduverse-visuals.css";
import KnowledgeScene from "../../components/three/KnowledgeScene";

export default function StudentDashboard() {
  const [learning, setLearning] = useState({ recentCourses: [], recentlyWatched: [], bookmarks: [] });
  const [learningLoaded, setLearningLoaded] = useState(false);
  const [recommended, setRecommended] = useState([]);
  const [supportTickets, setSupportTickets] = useState([]);

  // learning activity, recommendations, and support messages load separately so they never block the dashboard
  useEffect(() => {
    let mounted = true;
    Promise.allSettled([getLearningSummary(), getRecommendations(4), listMyTickets({ limit: 5 })]).then(([sum, rec, sup]) => {
      if (!mounted) return;
      if (sum.status === "fulfilled") setLearning({
        recentCourses: sum.value.recentCourses || [],
        recentlyWatched: sum.value.recentlyWatched || [],
        bookmarks: sum.value.bookmarks || [],
      });
      if (rec.status === "fulfilled") setRecommended(rec.value.courses || []);
      if (sup.status === "fulfilled") setSupportTickets(sup.value.tickets || []);
      setLearningLoaded(true);
    });
    return () => { mounted = false; };
  }, []);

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
      <AnnouncementBanner />
      <div className="rs-st-hero" style={{
        borderRadius: 20, padding: "2.2rem 2rem", marginBottom: "1.4rem", position: "relative", overflow: "hidden",
        background: "radial-gradient(ellipse 80% 90% at 20% 0%,rgba(15, 118, 110,0.28),transparent 65%),rgba(255,255,255,0.035)",
        border: `1px solid ${T.border}`,
      }}>
        <div style={{ position: "absolute", right: -60, top: -80, width: 280, height: 280, borderRadius: "50%", background: "rgba(45, 212, 191,0.18)", filter: "blur(70px)", animation: "float 8s ease-in-out infinite" }} />
        <div className="ev-dash-art">
          <KnowledgeScene
            variant="orbit"
            aspect={1.5}
            fallback={
              <div className="ev-crop ev-dash-crop">
                <img src="/assets/eduverse/eduverse-student-dashboard.png" alt="" width={710} height={490} loading="lazy" decoding="async" draggable="false" />
              </div>
            }
          />
        </div>
        <div style={{ position: "relative" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", padding: "0.35rem 0.9rem", borderRadius: 50, border: "1px solid rgba(129,140,248,0.3)", background: "rgba(15, 118, 110,0.1)", color: T.accentSoft, fontSize: "0.78rem", fontWeight: 500, marginBottom: "1rem" }}>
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
                  background: b.isToday ? T.grad : "linear-gradient(180deg,rgba(129,140,248,0.45),rgba(45, 212, 191,0.12))"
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

      <div className="adm-grid-2" style={{ marginTop: "1rem", marginBottom: "1rem" }}>
        <Card>
          <div style={{ fontWeight: 700, marginBottom: "1rem" }}>Recently watched</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            {learning.recentlyWatched.map((w) => (
              <div key={`${w.courseId}-${w.lectureId}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: "0.88rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{w.lectureTitle}</div>
                  <div style={{ color: T.muted, fontSize: "0.76rem" }}>{w.courseTitle} · stopped at {fmtTime(w.position)}</div>
                  <div style={{ marginTop: 6 }}><ProgressBar value={w.percent} /></div>
                </div>
                <Link to={`/course/${w.courseSlug}/learn`} style={{ textDecoration: "none", flexShrink: 0 }}><Btn small variant="ghost">Resume</Btn></Link>
              </div>
            ))}
            {learningLoaded && !learning.recentlyWatched.length && (
              <div style={{ color: T.muted, fontSize: "0.85rem" }}>Lectures you watch will appear here so you can pick up where you stopped.</div>
            )}
          </div>
        </Card>

        <Card>
          <div style={{ fontWeight: 700, marginBottom: "1rem" }}>Bookmarks</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            {learning.bookmarks.map((b) => (
              <Link key={b.id} to={b.course ? `/course/${b.course.slug}/learn` : "#"} style={{ textDecoration: "none", color: "inherit" }}>
                <div style={{ fontWeight: 600, fontSize: "0.88rem" }}>{b.lectureTitle ? `★ ${b.lectureTitle}` : `★ ${b.course?.title || "Course"}`}</div>
                <div style={{ color: T.muted, fontSize: "0.76rem" }}>{b.lectureTitle ? b.course?.title : "Saved course"}</div>
              </Link>
            ))}
            {learningLoaded && !learning.bookmarks.length && (
              <div style={{ color: T.muted, fontSize: "0.85rem" }}>No bookmarks yet. Use ☆ on a lecture or course card to save it.</div>
            )}
          </div>
        </Card>
      </div>

      <div className="adm-grid-2" style={{ marginBottom: "1rem" }}>
        <Card>
          <div style={{ fontWeight: 700, marginBottom: "1rem" }}>Recently accessed courses</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            {learning.recentCourses.map((c) => (
              <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                <div style={{ fontWeight: 600, fontSize: "0.88rem", minWidth: 0 }}>{c.title}</div>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexShrink: 0 }}>
                  <span style={{ color: T.muted, fontSize: "0.74rem" }}>{new Date(c.lastWatchedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                  <Link to={`/course/${c.slug}/learn`} style={{ textDecoration: "none" }}><Btn small variant="ghost">Open</Btn></Link>
                </div>
              </div>
            ))}
            {learningLoaded && !learning.recentCourses.length && (
              <div style={{ color: T.muted, fontSize: "0.85rem" }}>Courses you open will show up here.</div>
            )}
          </div>
        </Card>

        <Card>
          <div style={{ fontWeight: 700, marginBottom: "1rem" }}>Recommended for you</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            {recommended.map((c) => (
              <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: "0.88rem" }}>{c.title}</div>
                  <div style={{ color: T.muted, fontSize: "0.76rem" }}>{c.reason}</div>
                </div>
                <Link to={`/course/${c.slug}`} style={{ textDecoration: "none", flexShrink: 0 }}><Btn small variant="ghost">View</Btn></Link>
              </div>
            ))}
            {learningLoaded && !recommended.length && (
              <div style={{ color: T.muted, fontSize: "0.85rem" }}>No new recommendations right now.</div>
            )}
          </div>
        </Card>
      </div>

      <Card style={{ marginBottom: "1rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", gap: 10 }}>
          <div>
            <div style={{ fontWeight: 700 }}>Admin Support Messages</div>
            <div style={{ color: T.muted, fontSize: "0.78rem" }}>Replies from the EduVerse support team</div>
          </div>
          <Link to="/student/support" style={{ color: T.accentSoft, fontSize: "0.8rem", textDecoration: "none" }}>
            Open Support →
          </Link>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
          {supportTickets.map((t) => {
            const adminMsgs = (t.messages || []).filter((m) => m.fromSupport);
            const latestAdmin = adminMsgs[adminMsgs.length - 1];
            return (
              <div
                key={t.id}
                style={{
                  padding: "0.85rem 1rem",
                  borderRadius: 12,
                  background: latestAdmin ? "var(--primary-soft)" : "var(--bg)",
                  border: `1px solid ${t.status === "waiting_user" ? "rgba(245,158,11,0.35)" : T.border}`,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
                    <span style={{ fontSize: "0.74rem", color: T.muted }}>{t.ticketNo}</span>
                    <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>{t.subject}</span>
                    <Badge kind={t.status === "waiting_user" ? "pending" : t.status === "resolved" ? "completed" : "active"}>
                      {t.status === "waiting_user" ? "Admin replied" : t.status}
                    </Badge>
                  </div>
                  {latestAdmin ? (
                    <div style={{ fontSize: "0.84rem", color: T.text, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>
                      <strong style={{ color: "var(--primary)" }}>Admin:</strong> {latestAdmin.body}
                    </div>
                  ) : (
                    <div style={{ fontSize: "0.82rem", color: T.muted }}>
                      Waiting for support team response.
                    </div>
                  )}
                </div>
                <Link to={`/student/support?ticket=${t.id}`} style={{ textDecoration: "none", flexShrink: 0 }}>
                  <Btn small variant={t.status === "waiting_user" ? "primary" : "ghost"}>
                    {t.status === "waiting_user" ? "Reply" : "View"}
                  </Btn>
                </Link>
              </div>
            );
          })}
          {learningLoaded && !supportTickets.length && (
            <div style={{ color: T.muted, fontSize: "0.85rem" }}>
              No support tickets yet. Need help? Visit Support to send a message to admin.
            </div>
          )}
        </div>
      </Card>

      <AiLearningPathCard />
    </>
  );
}
