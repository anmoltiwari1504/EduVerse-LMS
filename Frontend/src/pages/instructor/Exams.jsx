import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, Button, Message, Badge, Empty, Pager } from "./ui";
import { C, inputStyle, errorText, fmtDateTime } from "./theme";
import { listInstructorCourses } from "../../services/instructorService";
import { listExams, deleteExam, setExamStatus } from "../../services/examService";

const STATUS_TONE = { draft: "draft", published: "live", archived: "neutral" };

// The instructor's examinations, with status actions. Every action is checked on the server.
export default function Exams() {
  const [courses, setCourses] = useState([]);
  const [filters, setFilters] = useState({ courseId: "", status: "all", page: 1 });
  const [data, setData] = useState({ exams: [], pages: 1, total: 0 });
  const [message, setMessage] = useState({ type: "error", text: "" });
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    listInstructorCourses({ limit: 100 }).then((r) => setCourses(r.courses || [])).catch(() => {});
  }, []);

  const load = useCallback(() => listExams({ ...filters, limit: 12 }).then(setData).catch((err) => setMessage({ type: "error", text: errorText(err, "Could not load examinations") })), [filters]);
  useEffect(() => { load(); }, [load]);

  const act = async (exam, action) => {
    setBusyId(exam._id); setMessage({ type: "error", text: "" });
    try {
      if (action === "delete") {
        if (!window.confirm(`Delete "${exam.title}"?`)) return;
        await deleteExam(exam._id);
        setMessage({ type: "success", text: "Examination deleted" });
      } else {
        const r = await setExamStatus(exam._id, action);
        setMessage({ type: "success", text: r.message });
      }
      await load();
    } catch (err) {
      setMessage({ type: "error", text: errorText(err) });
    } finally { setBusyId(""); }
  };

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 800 }}>Examinations</h1>
          <p style={{ color: C.muted, fontSize: "0.9rem" }}>Create timed exams, publish them to enrolled students, and review results.</p>
        </div>
        <Link to="/instructor/exams/new" style={{ textDecoration: "none" }}><Button>+ New examination</Button></Link>
      </div>
      <Message type={message.type} text={message.text} />

      <Card>
        <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
          <select style={inputStyle} value={filters.courseId} onChange={(e) => setFilters({ ...filters, courseId: e.target.value, page: 1 })} aria-label="Course">
            <option value="">All courses</option>
            {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
          </select>
          <select style={inputStyle} value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })} aria-label="Status">
            <option value="all">All statuses</option><option value="draft">Drafts</option><option value="published">Published</option><option value="archived">Archived</option>
          </select>
        </div>
      </Card>

      {data.exams.length === 0 ? <Empty>No examinations match. Create one to get started.</Empty> : data.exams.map((exam) => (
        <Card key={exam._id}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div style={{ minWidth: 0, flex: "1 1 260px" }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <strong style={{ fontSize: "1.02rem" }}>{exam.title}</strong>
                <Badge tone={STATUS_TONE[exam.status]}>{exam.status}</Badge>
              </div>
              <div style={{ color: C.muted, fontSize: "0.82rem", marginTop: 4 }}>
                {exam.course?.title || "Course"} · {exam.durationMinutes} min · {exam.totalMarks} marks (pass {exam.passingMarks}) · {exam.maxAttempts} attempt{exam.maxAttempts === 1 ? "" : "s"}
              </div>
              <div style={{ color: C.muted, fontSize: "0.82rem" }}>{fmtDateTime(exam.startsAt)} → {fmtDateTime(exam.endsAt)}</div>
              <div style={{ color: C.muted, fontSize: "0.82rem", marginTop: 4 }}>{exam.attempts} finished · {exam.inProgress} in progress</div>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "flex-start" }}>
              <Link to={`/instructor/exams/${exam._id}/edit`} style={{ textDecoration: "none" }}><Button variant="ghost">Edit</Button></Link>
              <Link to={`/instructor/exams/${exam._id}/preview`} style={{ textDecoration: "none" }}><Button variant="ghost">Preview</Button></Link>
              <Link to={`/instructor/exams/${exam._id}/results`} style={{ textDecoration: "none" }}><Button variant="ghost">Results</Button></Link>
              {exam.status !== "published" && exam.status !== "archived" && <Button disabled={busyId === exam._id} onClick={() => act(exam, "publish")}>Publish</Button>}
              {exam.status === "published" && <Button variant="ghost" disabled={busyId === exam._id} onClick={() => act(exam, "unpublish")}>Unpublish</Button>}
              {exam.status !== "archived" && <Button variant="ghost" disabled={busyId === exam._id} onClick={() => act(exam, "archive")}>Archive</Button>}
              {exam.attempts + exam.inProgress === 0 && <Button variant="danger" disabled={busyId === exam._id} onClick={() => act(exam, "delete")}>Delete</Button>}
            </div>
          </div>
        </Card>
      ))}
      <Pager page={filters.page} pages={data.pages} onChange={(p) => setFilters((f) => ({ ...f, page: p }))} />
    </div>
  );
}
