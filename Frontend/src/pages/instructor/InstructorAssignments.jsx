import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import {
  listInstructorAssignments, listInstructorCourses, createInstructorAssignment, updateInstructorAssignment,
  deleteInstructorAssignment, getInstructorSubmissions, gradeInstructorSubmission,
} from "../../services/instructorService";
import { Card, Button, Badge, Field, Message, Empty } from "./ui";
import { C, inputStyle, fmtDateTime, errorText } from "./theme";

const toastOpts = { autoClose: 2000, position: "bottom-left", theme: "dark" };
const localInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const BLANK = { title: "", description: "", dueDate: "", maxScore: "100" };

export default function InstructorAssignments() {
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(BLANK);
  const [createCourse, setCreateCourse] = useState("");
  const [editingId, setEditingId] = useState("");
  const [editDraft, setEditDraft] = useState(BLANK);
  const [openId, setOpenId] = useState("");
  const [subs, setSubs] = useState({ assignment: null, submissions: [] });
  const [grades, setGrades] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listInstructorCourses({ limit: 100 }).then((r) => {
      setCourses(r.courses || []);
      if (r.courses?.length) setCreateCourse((c) => c || r.courses[0]._id);
    }).catch(() => {});
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    return listInstructorAssignments({ courseId })
      .then((r) => { setAssignments(r.assignments || []); setError(""); })
      .catch((err) => setError(errorText(err, "Could not load assignments")))
      .finally(() => setLoading(false));
  }, [courseId]);

  useEffect(() => { load(); }, [load]);

  const openSubmissions = async (a) => {
    if (openId === a._id) { setOpenId(""); return; }
    setOpenId(a._id);
    try {
      const r = await getInstructorSubmissions(a._id);
      setSubs({ assignment: r.assignment, submissions: r.submissions });
      setGrades(Object.fromEntries(r.submissions.map((s) => [s.id, { grade: s.grade ?? "", feedback: s.feedback || "" }])));
    } catch (err) {
      toast.error(errorText(err, "Could not load submissions"), toastOpts);
    }
  };

  const create = async (e) => {
    e.preventDefault();
    if (!createCourse) return toast.error("Choose a course first", toastOpts);
    if (form.title.trim().length < 1) return toast.error("Give the assignment a title", toastOpts);
    if (!form.dueDate) return toast.error("Set a deadline", toastOpts);
    setBusy(true);
    try {
      await createInstructorAssignment(createCourse, {
        title: form.title.trim(),
        description: form.description.trim(),
        dueDate: new Date(form.dueDate).toISOString(),
        maxScore: Number(form.maxScore) || 100,
      });
      toast.success("Assignment created", toastOpts);
      setForm(BLANK);
      await load();
    } catch (err) {
      toast.error(errorText(err, "Could not create the assignment"), toastOpts);
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async (id) => {
    setBusy(true);
    try {
      await updateInstructorAssignment(id, {
        title: editDraft.title.trim(),
        description: editDraft.description.trim(),
        dueDate: new Date(editDraft.dueDate).toISOString(),
        maxScore: Number(editDraft.maxScore),
      });
      toast.success("Assignment saved", toastOpts);
      setEditingId("");
      await load();
    } catch (err) {
      toast.error(errorText(err, "Could not save"), toastOpts);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (a) => {
    if (!window.confirm(`Delete “${a.title}” and all its submissions?`)) return;
    try {
      await deleteInstructorAssignment(a._id);
      toast.success("Assignment deleted", toastOpts);
      await load();
    } catch (err) {
      toast.error(errorText(err, "Could not delete"), toastOpts);
    }
  };

  const grade = async (s) => {
    const g = grades[s.id] || {};
    if (g.grade === "" || g.grade === undefined) return toast.error("Enter a grade", toastOpts);
    try {
      await gradeInstructorSubmission(s.id, { grade: Number(g.grade), feedback: (g.feedback || "").trim() });
      toast.success("Grade saved. The student is notified.", toastOpts);
      const r = await getInstructorSubmissions(openId);
      setSubs({ assignment: r.assignment, submissions: r.submissions });
      load();
    } catch (err) {
      toast.error(errorText(err, "Could not save the grade"), toastOpts);
    }
  };

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 800 }}>Assignments</h1>
          <p style={{ color: C.muted, fontSize: "0.88rem" }}>Set deadlines and instructions, then review and grade submissions.</p>
        </div>
        <select aria-label="Filter assignments by course" value={courseId} onChange={(e) => setCourseId(e.target.value)} style={{ ...inputStyle, width: "auto", minWidth: 220 }}>
          <option value="">All my courses</option>
          {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
        </select>
      </div>

      <Card>
        <div style={{ fontWeight: 700, marginBottom: "0.9rem" }}>New assignment</div>
        {courses.length === 0 ? <Empty>Create a course first, then add assignments to it.</Empty> : (
          <form onSubmit={create} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,220px),1fr))", gap: "0.9rem" }}>
            <Field label="Course">
              <select aria-label="Assignment course" value={createCourse} onChange={(e) => setCreateCourse(e.target.value)} style={inputStyle}>
                {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
              </select>
            </Field>
            <Field label="Title"><input aria-label="Assignment title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={200} style={inputStyle} /></Field>
            <Field label="Deadline"><input aria-label="Assignment deadline" type="datetime-local" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} style={inputStyle} /></Field>
            <Field label="Max score"><input aria-label="Max score" type="number" min="1" max="1000" value={form.maxScore} onChange={(e) => setForm({ ...form, maxScore: e.target.value })} style={inputStyle} /></Field>
            <Field label="Instructions" style={{ gridColumn: "1 / -1" }}>
              <textarea aria-label="Assignment instructions" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={5000} style={{ ...inputStyle, resize: "vertical" }} />
            </Field>
            <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end" }}>
              <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Create assignment"}</Button>
            </div>
          </form>
        )}
      </Card>

      {loading ? <Empty>Loading assignments…</Empty> : assignments.length === 0 ? (
        <Card><Empty>No assignments yet.</Empty></Card>
      ) : assignments.map((a) => (
        <Card key={a._id}>
          {editingId === a._id ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,200px),1fr))", gap: 8 }}>
              <input aria-label="Edit title" value={editDraft.title} onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })} style={inputStyle} />
              <input aria-label="Edit deadline" type="datetime-local" value={editDraft.dueDate} onChange={(e) => setEditDraft({ ...editDraft, dueDate: e.target.value })} style={inputStyle} />
              <input aria-label="Edit max score" type="number" min="1" max="1000" value={editDraft.maxScore} onChange={(e) => setEditDraft({ ...editDraft, maxScore: e.target.value })} style={inputStyle} />
              <textarea aria-label="Edit instructions" rows={3} value={editDraft.description} onChange={(e) => setEditDraft({ ...editDraft, description: e.target.value })} style={{ ...inputStyle, gridColumn: "1 / -1", resize: "vertical" }} />
              <div style={{ gridColumn: "1 / -1", display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <Button disabled={busy} onClick={() => saveEdit(a._id)}>Save</Button>
                <Button variant="ghost" onClick={() => setEditingId("")}>Cancel</Button>
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
              <div style={{ minWidth: 0, flex: "1 1 260px" }}>
                <strong>{a.title}</strong>
                <div style={{ color: C.muted, fontSize: "0.78rem", marginTop: 4 }}>
                  {a.course?.title} · due {fmtDateTime(a.dueDate)} · max {a.maxScore}
                </div>
                {a.description && <div style={{ color: "#c4c1da", fontSize: "0.84rem", marginTop: 6, whiteSpace: "pre-wrap" }}>{a.description}</div>}
              </div>
              <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                <Badge tone={new Date(a.dueDate) < new Date() ? "danger" : "neutral"}>{a.submissions} submitted · {a.graded} graded</Badge>
                <Button variant="ghost" onClick={() => openSubmissions(a)}>{openId === a._id ? "Hide submissions" : "Submissions"}</Button>
                <Button variant="ghost" onClick={() => { setEditingId(a._id); setEditDraft({ title: a.title, description: a.description || "", dueDate: localInput(a.dueDate), maxScore: String(a.maxScore) }); }}>Edit</Button>
                <Button variant="danger" onClick={() => remove(a)}>Delete</Button>
              </div>
            </div>
          )}

          {openId === a._id && (
            <div style={{ marginTop: 14, borderTop: `1px solid ${C.border}`, paddingTop: 12, display: "grid", gap: 10 }}>
              {subs.submissions.length === 0 ? <Empty>No submissions yet.</Empty> : subs.submissions.map((s) => (
                <div key={s.id} style={{ border: `1px solid ${C.border}`, borderRadius: 12, padding: "0.8rem", display: "grid", gap: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                    <strong style={{ fontSize: "0.9rem" }}>{s.student?.name || "Student"}</strong>
                    <span style={{ color: C.muted, fontSize: "0.76rem" }}>{s.student?.email} · submitted {fmtDateTime(s.submittedAt)}</span>
                  </div>
                  {s.content && <div style={{ color: "#c4c1da", fontSize: "0.86rem", whiteSpace: "pre-wrap" }}>{s.content}</div>}
                  {s.fileUrl && <a href={s.fileUrl} target="_blank" rel="noopener noreferrer" style={{ color: "#a5b4fc", fontSize: "0.84rem" }}>Open attached link ↗</a>}
                  <div style={{ display: "grid", gridTemplateColumns: "minmax(100px,140px) 1fr auto", gap: 8, alignItems: "start" }}>
                    <input aria-label={`Grade for ${s.student?.name || "student"} out of ${subs.assignment?.maxScore}`} type="number" min="0" max={subs.assignment?.maxScore} value={grades[s.id]?.grade ?? ""} onChange={(e) => setGrades({ ...grades, [s.id]: { ...grades[s.id], grade: e.target.value } })} placeholder={`0–${subs.assignment?.maxScore}`} style={inputStyle} />
                    <textarea aria-label="Feedback" rows={2} maxLength={2000} value={grades[s.id]?.feedback ?? ""} onChange={(e) => setGrades({ ...grades, [s.id]: { ...grades[s.id], feedback: e.target.value } })} placeholder="Feedback for the student" style={{ ...inputStyle, resize: "vertical" }} />
                    <Button onClick={() => grade(s)}>{s.status === "graded" ? "Update" : "Grade"}</Button>
                  </div>
                  {s.status === "graded" && <div style={{ color: "#6b7280", fontSize: "0.74rem" }}>Graded {s.grade}/{subs.assignment?.maxScore}</div>}
                </div>
              ))}
            </div>
          )}
        </Card>
      ))}
      <Message text={error} />
    </div>
  );
}
