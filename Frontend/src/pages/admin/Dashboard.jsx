import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { Card, PageHeader, StatCard, Btn, Badge, UserCell, T, money, fmtDate } from "./ui";
import { toast } from "react-toastify";
import API from "../../services/api";

// activity feed dot colours, matching the `tone` the API stores
const TONE = { green: T.green, amber: T.amber, red: T.red, indigo: T.accent };

function formatRevenue(amount) {
  if (amount >= 100000) return "₹" + (amount / 100000).toFixed(2) + "L";
  return "₹" + amount.toLocaleString("en-IN");
}

// "+12%" for percentage stats, "+3" for counts
function formatChange(metric) {
  const sign = metric.change >= 0 ? "+" : "";
  return `${sign}${metric.change}${metric.unit === "percent" ? "%" : ""}`;
}

function timeAgo(dateStr) {
  if (!dateStr) return "";
  const diff = (Date.now() - new Date(dateStr)) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hrs ago`;
  if (diff < 172800) return "Yesterday";
  return new Date(dateStr).toLocaleDateString("en-IN");
}

function SkeletonBar() {
  return (
    <div style={{ height: 16, borderRadius: 8, background: "rgba(255,255,255,0.08)", animation: "pulse 1.5s ease-in-out infinite" }} />
  );
}

function SkeletonCard() {
  return (
    <Card>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <SkeletonBar />
        <div style={{ height: 32, borderRadius: 8, background: "rgba(255,255,255,0.08)", animation: "pulse 1.5s ease-in-out infinite" }} />
        <SkeletonBar />
      </div>
    </Card>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [months, setMonths] = useState(6);

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await API.get("/anmol/dashboard", { params: { months } });
      setData(res.data);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }, [months]);

  useEffect(() => { fetchDashboard(); }, [fetchDashboard]);

  const handleApprove = async (id) => {
    try {
      await API.post(`/anmol/instructors/${id}/approve`);
      toast.success("Instructor approved");
      fetchDashboard();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Approval failed");
    }
  };

  const handleReject = async (id) => {
    try {
      await API.post(`/anmol/instructors/${id}/reject`);
      toast.success("Instructor rejected");
      fetchDashboard();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Rejection failed");
    }
  };

  const s = data?.stats;
  const stats = s
    ? [
        { label: "Total Students", value: s.students.value.toLocaleString("en-IN"), delta: formatChange(s.students), up: s.students.change >= 0, icon: "🎓" },
        { label: "Instructors", value: s.instructors.value.toLocaleString("en-IN"), delta: formatChange(s.instructors), up: s.instructors.change >= 0, icon: "🧑‍🏫" },
        { label: "Active Courses", value: s.activeCourses.value.toLocaleString("en-IN"), delta: formatChange(s.activeCourses), up: s.activeCourses.change >= 0, icon: "📚" },
        { label: "Revenue (Month)", value: formatRevenue(s.revenue.value), delta: formatChange(s.revenue), up: s.revenue.change >= 0, icon: "💰" },
      ]
    : [];

  const revenue = data?.revenueChart ?? [];
  const monthly = revenue.map((r) => ({ m: r.month, v: r.amount ?? 0 }));
  const max = monthly.length ? Math.max(...monthly.map((b) => b.v), 1) : 1;
  const activity = data?.recentActivity ?? [];
  const pending = data?.pendingApprovals ?? [];
  const pendingCount = data?.pendingCount ?? pending.length;
  const enrollments = data?.latestEnrollments ?? [];

  // downloads the figures currently on screen as a CSV
  const exportReport = () => {
    if (!data) return;
    const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["Metric", "Value", "Change"],
      ["Total students", s.students.value, formatChange(s.students)],
      ["Instructors", s.instructors.value, formatChange(s.instructors)],
      ["Active courses", s.activeCourses.value, formatChange(s.activeCourses)],
      ["Revenue this month (INR)", s.revenue.value, formatChange(s.revenue)],
      ["Pending instructor approvals", pendingCount, ""],
      [],
      ["Month", "Revenue (INR)"],
      ...revenue.map((r) => [`${r.month} ${r.year}`, r.amount ?? 0]),
    ];
    const csv = rows.map((r) => r.map(cell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `dashboard-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }`}</style>
      <PageHeader
        title="Dashboard"
        subtitle="Welcome back — here's what's happening on EduVerse today."
        actions={
          <>
            <Btn variant="ghost" onClick={exportReport} disabled={!data}>Export report</Btn>
            <Link to="/anmol/courses" style={{ textDecoration: "none" }}><Btn>+ New course</Btn></Link>
          </>
        }
      />

      {/* Stats */}
      <div className="adm-grid-4" style={{ marginBottom: "1rem" }}>
        {loading
          ? [0,1,2,3].map(i => <SkeletonCard key={i} />)
          : stats.map((st) => <StatCard key={st.label} {...st} />)
        }
      </div>

      {/* Operations */}
      {!loading && data?.operations && (() => {
        const o = data.operations;
        const items = [
          { label: "Courses suspended", value: o.moderation.suspended, to: "/anmol/course-review" },
          { label: "Drafts awaiting publish", value: o.moderation.drafts, to: "/anmol/courses" },
          { label: "Open tickets", value: o.tickets.open + o.tickets.inProgress + o.tickets.waitingUser, to: "/anmol/support" },
          { label: "Urgent open tickets", value: o.tickets.urgentOpen, to: "/anmol/support" },
          { label: "Unassigned tickets", value: o.tickets.unassignedOpen, to: "/anmol/support" },
          { label: "Refunds to decide", value: o.refunds.requested, to: "/anmol/refunds", sub: money(o.refunds.requestedAmount) },
          { label: "Approved, not settled", value: o.refunds.approved - o.refunds.settlementRecorded, to: "/anmol/refunds" },
          { label: "Live announcements", value: o.announcements.live, to: "/anmol/announcements", sub: `${o.announcements.scheduled} scheduled` },
        ];
        return (
          <Card style={{ marginBottom: "1rem" }}>
            <div style={{ fontWeight: 700, color: T.text, marginBottom: "0.9rem" }}>Operations</div>
            <div className="adm-grid-4">
              {items.map((it) => (
                <Link key={it.label} to={it.to} style={{ textDecoration: "none", color: "inherit" }}>
                  <div style={{ padding: "0.9rem", borderRadius: 12, background: T.card, border: `1px solid ${T.border}` }}>
                    <div style={{ fontSize: "1.4rem", fontWeight: 700, color: T.text }}>{it.value}</div>
                    <div style={{ fontSize: "0.78rem", color: T.muted }}>{it.label}</div>
                    {it.sub && <div style={{ fontSize: "0.72rem", color: T.muted, marginTop: 2 }}>{it.sub}</div>}
                  </div>
                </Link>
              ))}
            </div>
            {o.recentActivity?.length > 0 && (
              <div style={{ marginTop: "1rem", display: "grid", gap: 6 }}>
                {o.recentActivity.map((a) => (
                  <div key={a.id} style={{ fontSize: "0.82rem", color: T.muted }}>
                    <span style={{ color: T.text }}>{a.actor || "System"}</span> · {a.summary || a.action} · {fmtDate(a.createdAt)}
                  </div>
                ))}
              </div>
            )}
          </Card>
        );
      })()}

      <div className="adm-grid-2" style={{ marginBottom: "1rem" }}>
        {/* Revenue Chart */}
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.4rem" }}>
            <div>
              <div style={{ fontWeight: 700 }}>Revenue overview</div>
              <div style={{ color: T.muted, fontSize: "0.8rem" }}>Last {months} months · paid enrollments</div>
            </div>
            <select
              className="adm-input"
              value={months}
              onChange={(e) => setMonths(Number(e.target.value))}
              style={{ background: "var(--surface)", border: "1px solid var(--border)", color: T.text, borderRadius: 8, padding: "0.4rem 0.7rem", fontFamily: "inherit", fontSize: "0.8rem" }}
            >
              <option value={6} style={{ background: "#FFFFFF", color: "#0F172A" }}>6 months</option>
              <option value={12} style={{ background: "#FFFFFF", color: "#0F172A" }}>12 months</option>
            </select>
          </div>
          {loading ? (
            <div style={{ height: 220, display: "flex", alignItems: "center", justifyContent: "center", color: T.muted }}>Loading…</div>
          ) : (
            <div className="adm-bars" style={{ display: "flex", alignItems: "flex-end", gap: "1rem", height: 220, padding: "0 0.5rem" }}>
              {monthly.map((b, i) => (
                <div key={`${b.m}-${i}`} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, height: "100%", justifyContent: "flex-end" }}>
                  <span style={{ fontSize: "0.72rem", color: T.muted }}>{formatRevenue(b.v)}</span>
                  <div style={{
                    width: "100%", maxWidth: 48, height: `${(b.v / max) * 82}%`, minHeight: 2, borderRadius: "8px 8px 0 0",
                    background: i === monthly.length - 1 ? T.grad : "linear-gradient(180deg,rgba(129,140,248,0.45),rgba(45, 212, 191,0.12))",
                    border: `1px solid ${T.borderHi}`, borderBottom: "none",
                  }} />
                  <span style={{ fontSize: "0.78rem", color: T.muted }}>{b.m}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Recent Activity */}
        <Card>
          <div style={{ fontWeight: 700, marginBottom: "1.1rem" }}>Recent activity</div>
          {loading ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {[0,1,2,3,4].map(i => <SkeletonBar key={i} />)}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {activity.map((a, i) => {
                const dot = TONE[a.tone] || T.accent;
                return (
                  <div key={a._id || i} style={{ display: "flex", gap: 12 }}>
                    <span style={{ width: 9, height: 9, borderRadius: "50%", background: dot, marginTop: 6, flexShrink: 0, boxShadow: `0 0 10px ${dot}88` }} />
                    <div>
                      <div style={{ fontSize: "0.86rem", lineHeight: 1.4 }}>{a.text}</div>
                      <div style={{ fontSize: "0.72rem", color: T.muted }}>{timeAgo(a.createdAt)}</div>
                    </div>
                  </div>
                );
              })}
              {!activity.length && <div style={{ color: T.muted, fontSize: "0.85rem" }}>No recent activity.</div>}
            </div>
          )}
        </Card>
      </div>

      <div className="adm-grid-eq">
        {/* Pending Approvals */}
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
            <div style={{ fontWeight: 700 }}>Pending approvals <span style={{ color: T.amber }}>({pendingCount})</span></div>
            <Link to="/anmol/instructors" style={{ color: T.accentSoft, fontSize: "0.8rem", textDecoration: "none" }}>View all →</Link>
          </div>
          {loading ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {[0,1].map(i => <SkeletonBar key={i} />)}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
              {pending.map((u) => (
                <div key={u._id || u.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <UserCell name={u.name} sub={`${u.role ?? "instructor"} · ${u.expertise || u.collegename || ""}`} />
                  <div style={{ display: "flex", gap: 6 }}>
                    <Btn small variant="success" onClick={() => handleApprove(u._id || u.id)}>Approve</Btn>
                    <Btn small variant="danger" onClick={() => handleReject(u._id || u.id)}>Reject</Btn>
                  </div>
                </div>
              ))}
              {!pending.length && <div style={{ color: T.muted, fontSize: "0.85rem" }}>No pending approvals.</div>}
            </div>
          )}
        </Card>

        {/* Latest Enrollments */}
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
            <div style={{ fontWeight: 700 }}>Latest enrollments</div>
            <Link to="/anmol/enrollments" style={{ color: T.accentSoft, fontSize: "0.8rem", textDecoration: "none" }}>View all →</Link>
          </div>
          {loading ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {[0,1,2,3].map(i => <SkeletonBar key={i} />)}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
              {enrollments.slice(0, 4).map((e, i) => (
                <div key={e.id || i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: "0.88rem" }}>{e.student}</div>
                    <div style={{ color: T.muted, fontSize: "0.76rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {e.course}
                    </div>
                  </div>
                  <Badge>{e.status ?? "active"}</Badge>
                </div>
              ))}
              {!enrollments.length && <div style={{ color: T.muted, fontSize: "0.85rem" }}>No enrollments yet.</div>}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
