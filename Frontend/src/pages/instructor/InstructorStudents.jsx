import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listInstructorStudents, listInstructorCourses } from "../../services/instructorService";
import { Card, Button, Badge, Pager, Empty, Message, ProgressBar, Field } from "./ui";
import { C, fmtDate, errorText, inputStyle } from "./theme";

export default function InstructorStudents() {
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ students: [], pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    listInstructorCourses({ limit: 100 }).then((r) => setCourses(r.courses || [])).catch(() => {});
  }, []);

  const load = useCallback(() => {
    return listInstructorStudents({ courseId, status, search: query, page, limit: 20 })
      .then((r) => { setData(r); setError(""); })
      .catch((err) => setError(errorText(err, "Could not load students")))
      .finally(() => setLoading(false));
  }, [courseId, status, query, page]);

  useEffect(() => { load(); }, [load]);

  const select = (setter) => (e) => { setter(e.target.value); setPage(1); };

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <div>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 800 }}>Students</h1>
        <p style={{ color: C.muted, fontSize: "0.88rem" }}>Learners enrolled in your courses, with their progress.</p>
      </div>

      <Card style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,200px),1fr))", gap: "0.9rem", alignItems: "end" }}>
        <Field label="Course">
          <select aria-label="Filter by course" value={courseId} onChange={select(setCourseId)} style={inputStyle}>
            <option value="">All my courses</option>
            {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
          </select>
        </Field>
        <Field label="Status">
          <select aria-label="Filter by status" value={status} onChange={select(setStatus)} style={inputStyle}>
            <option value="all">Enrolled (all)</option>
            <option value="active">In progress</option>
            <option value="completed">Completed</option>
          </select>
        </Field>
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()); }} style={{ display: "flex", gap: 8 }}>
          <Field label="Search name or email" style={{ flex: 1 }}>
            <input aria-label="Search students" value={search} onChange={(e) => setSearch(e.target.value)} style={inputStyle} />
          </Field>
          <Button variant="ghost" type="submit" style={{ alignSelf: "end" }}>Search</Button>
        </form>
      </Card>

      <Message text={error} />
      {loading ? <Empty>Loading students…</Empty> : data.students.length === 0 ? (
        <Card><Empty>{query || courseId || status !== "all" ? "No students match these filters." : "No students have enrolled yet."}</Empty></Card>
      ) : (
        <div style={{ display: "grid", gap: "0.7rem" }}>
          {data.students.map((s) => (
            <Card key={s.enrollmentId} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,190px),1fr))", gap: "0.9rem", alignItems: "center" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{s.student.name}</div>
                <div style={{ color: C.muted, fontSize: "0.8rem", wordBreak: "break-all" }}>{s.student.email}</div>
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: "0.88rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.course.title}</div>
                <div style={{ color: C.muted, fontSize: "0.76rem" }}>Enrolled {fmtDate(s.enrolledAt)} · last active {s.lastAccessedAt ? fmtDate(s.lastAccessedAt) : "never"}</div>
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.76rem", color: C.muted, marginBottom: 4 }}>
                  <span>{s.completedLessons}/{s.totalLessons} lessons</span><span>{s.progress}%</span>
                </div>
                <ProgressBar value={s.progress} />
                <div style={{ marginTop: 6 }}>{s.status === "completed" ? <Badge tone="live">Completed</Badge> : <Badge>In progress</Badge>}</div>
              </div>
              <Link to={`/instructor/students/${s.student.id}`} style={{ textDecoration: "none" }}><Button variant="ghost">View</Button></Link>
            </Card>
          ))}
        </div>
      )}
      <Pager page={page} pages={data.pages} onChange={setPage} />
    </div>
  );
}
