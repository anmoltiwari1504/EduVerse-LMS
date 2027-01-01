import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { PageHeader, Toolbar, SearchInput, Select, Card, Badge, Btn, T } from "./ui";
import { getMyCourses } from "../../services/studentService";
import { fileUrl } from "../../utils/session";
import { ProgressBar } from "./Dashboard";
import { myCourses as fallbackCourses } from "./studentData";

export default function MyCourses() {
  const [tab, setTab] = useState("All");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("Sort: Recent");
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  const tabs = ["All", "In progress", "Completed"];

  useEffect(() => {
    let mounted = true;
    const statusParam = tab === "In progress" ? "active" : tab === "Completed" ? "completed" : "";
    
    getMyCourses({ status: statusParam, search })
      .then((res) => {
        if (mounted && res?.courses) {
          setCourses(res.courses);
        } else if (mounted) {
          setCourses(fallbackCourses);
        }
      })
      .catch((err) => {
        console.warn("Could not load courses from API, using local data:", err.message);
        if (mounted) setCourses(fallbackCourses);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => { mounted = false; };
  }, [tab, search]);

  const list = courses
    .filter((c) => {
      if (tab === "In progress") return c.status === "active";
      if (tab === "Completed") return c.status === "completed";
      return true;
    })
    .slice()
    .sort((a, b) => {
      if (sort === "Progress") return (b.progress || 0) - (a.progress || 0);
      if (sort === "Title") return (a.title || "").localeCompare(b.title || "");
      return 0;
    });

  return (
    <>
      <PageHeader
        title="My Courses"
        subtitle="Pick up right where you left off."
        actions={
          <Link to="/courses" style={{ textDecoration: "none" }}>
            <Btn>+ Browse courses</Btn>
          </Link>
        }
      />

      <Toolbar>
        <div className="rs-st-tabs" style={{ display: "flex", borderBottom: `1px solid ${T.border}` }}>
          {tabs.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                padding: "0.7rem 1.2rem",
                background: "transparent",
                border: "none",
                fontFamily: "inherit",
                cursor: "pointer",
                fontWeight: 600,
                fontSize: "0.88rem",
                position: "relative",
                color: tab === t ? T.accent : "#94a3b8",
                transition: "color .25s",
              }}
            >
              {t}
              {tab === t && (
                <span
                  style={{
                    position: "absolute",
                    left: "1.2rem",
                    right: "1.2rem",
                    bottom: -1,
                    height: 3,
                    borderRadius: 99,
                    background: "linear-gradient(90deg,#0F766E,#14B8A6)",
                    boxShadow: "0 0 10px rgba(99,102,241,0.5)",
                  }}
                />
              )}
            </button>
          ))}
        </div>
        <SearchInput
          placeholder="Search my courses…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select options={["Sort: Recent", "Progress", "Title"]} value={sort} onChange={(e) => setSort(e.target.value)} />
      </Toolbar>

      {loading ? (
        <div style={{ color: T.muted, padding: "2rem", textAlign: "center" }}>Loading courses…</div>
      ) : list.length === 0 ? (
        <Card style={{ textAlign: "center", padding: "3rem" }}>
          <div style={{ fontSize: "2.5rem", marginBottom: "0.8rem" }}>📚</div>
          <div style={{ fontWeight: 700, fontSize: "1.1rem" }}>No enrolled courses found</div>
          <p style={{ color: T.muted, margin: "0.5rem 0 1.2rem" }}>
            Browse our course catalog to start learning today.
          </p>
          <Link to="/courses" style={{ textDecoration: "none" }}>
            <Btn>Explore Courses</Btn>
          </Link>
        </Card>
      ) : (
        <div className="adm-grid-cards rs-auto-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))" }}>
          {list.map((c) => (
            <Card key={c.courseId || c.id} pad="0" hover style={{ overflow: "hidden" }}>
              <div
                style={{
                  aspectRatio: "16/9",
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "linear-gradient(135deg,rgba(15, 118, 110,0.15),rgba(45, 212, 191,0.1))",
                }}
              >
                {c.thumbnail ? (
                  <img
                    src={fileUrl(c.thumbnail)}
                    alt={c.title}
                    loading="lazy"
                    onError={(e) => { e.currentTarget.style.display = "none"; }}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  <span style={{ fontSize: "2.5rem", opacity: 0.4 }}>📚</span>
                )}
                <span
                  style={{
                    position: "absolute",
                    top: 10,
                    left: 10,
                    padding: "0.25rem 0.6rem",
                    borderRadius: 6,
                    background: "rgba(10,10,18,0.8)",
                    backdropFilter: "blur(10px)",
                    fontSize: "0.7rem",
                    fontWeight: 600,
                    color: T.accentSoft,
                    border: "1px solid rgba(129,140,248,0.2)",
                  }}
                >
                  {c.category || "Course"}
                </span>
                <span style={{ position: "absolute", top: 10, right: 10 }}>
                  <Badge kind={c.status}>{c.status === "completed" ? "Completed" : "In progress"}</Badge>
                </span>
              </div>
              <div style={{ padding: "1.2rem" }}>
                <div style={{ fontSize: "0.75rem", color: T.muted, marginBottom: 4 }}>
                  👤 {c.instructor || "Instructor"}
                </div>
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: "1rem",
                    lineHeight: 1.4,
                    marginBottom: "0.9rem",
                    minHeight: "2.8em",
                  }}
                >
                  {c.title}
                </div>
                <ProgressBar value={c.progress ?? 0} />
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "0.76rem",
                    color: T.muted,
                    margin: "6px 0 1rem",
                  }}
                >
                  <span>
                    {c.completedLessons !== undefined && c.totalLessons !== undefined
                      ? `${c.completedLessons} / ${c.totalLessons} lessons`
                      : `${c.lessons || "0"} lessons`}
                  </span>
                  <span style={{ color: T.accentSoft }}>{c.progress ?? 0}%</span>
                </div>
                <Link to={`/course/${c.slug}/learn`} style={{ textDecoration: "none", display: "block" }}>
                  <Btn
                    small
                    variant={c.status === "completed" ? "ghost" : "primary"}
                    style={{ width: "100%", justifyContent: "center" }}
                  >
                    {c.status === "completed" ? "Review course" : "▶ Resume"}
                  </Btn>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}