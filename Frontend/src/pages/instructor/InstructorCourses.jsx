import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { listInstructorCourses, publishInstructorCourse, unpublishInstructorCourse, deleteInstructorCourse } from "../../services/instructorService";
import { Card, Button, Badge, Pager, Empty, Message } from "./ui";
import { C, money, errorText, inputStyle } from "./theme";
import { fileUrl } from "../../utils/session";

const FILTERS = [["all", "All"], ["published", "Published"], ["draft", "Drafts"]];
const toastOpts = { autoClose: 2000, position: "bottom-left", theme: "dark" };

export default function InstructorCourses() {
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ courses: [], pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    return listInstructorCourses({ status, search: query, page, limit: 12 })
      .then((r) => { setData(r); setError(""); })
      .catch((err) => setError(errorText(err, "Could not load courses")))
      .finally(() => setLoading(false));
  }, [status, query, page]);

  useEffect(() => { load(); }, [load]);

  const act = async (course, fn, okText) => {
    setBusyId(course._id);
    try {
      await fn(course._id);
      toast.success(okText, toastOpts);
      await load();
    } catch (err) {
      toast.error(errorText(err, "Action failed"), toastOpts);
    } finally {
      setBusyId("");
    }
  };

  const remove = (course) => {
    if (!window.confirm(`Delete “${course.title}”? This removes its lectures and assignments and cannot be undone.`)) return;
    act(course, deleteInstructorCourse, "Course deleted");
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: "1.25rem" }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 800 }}>Your courses</h1>
          <p style={{ color: C.muted, fontSize: "0.88rem" }}>Create drafts, add lectures, then publish when you are ready.</p>
        </div>
        <Link to="/instructor/courses/new" style={{ textDecoration: "none" }}><Button>+ New course</Button></Link>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: "1rem", alignItems: "center" }}>
        <div role="tablist" style={{ display: "flex", gap: 6 }}>
          {FILTERS.map(([value, label]) => (
            <Button key={value} variant={status === value ? "primary" : "ghost"} onClick={() => { setStatus(value); setPage(1); }}>{label}</Button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()); }} style={{ display: "flex", gap: 8, flex: "1 1 240px", maxWidth: 380 }}>
          <input aria-label="Search courses" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by title" style={inputStyle} />
          <Button variant="ghost" type="submit">Search</Button>
        </form>
      </div>

      <Message text={error} />
      {loading ? <Empty>Loading courses…</Empty> : data.courses.length === 0 ? (
        <Card><Empty>{query || status !== "all" ? "No courses match these filters." : "You have not created a course yet. Start with a draft."}</Empty></Card>
      ) : (
        <div style={{ display: "grid", gap: "0.9rem" }}>
          {data.courses.map((c) => (
            <Card key={c._id} style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: "1rem", alignItems: "center" }}>
              <div style={{ display: "flex", gap: "1rem", alignItems: "center", minWidth: 0, flexWrap: "wrap" }}>
                <div style={{ width: 96, aspectRatio: "16/9", borderRadius: 10, overflow: "hidden", background: "linear-gradient(135deg,#1a1a2e,#12121f)", flexShrink: 0 }}>
                  {c.thumbnail && <img src={fileUrl(c.thumbnail)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <strong style={{ fontSize: "1rem" }}>{c.title}</strong>
                    <Badge tone={c.isPublished ? "live" : "draft"}>{c.isPublished ? "Published" : "Draft"}</Badge>
                  </div>
                  <div style={{ color: C.muted, fontSize: "0.8rem", marginTop: 4 }}>
                    {c.category} · {c.level} · {money(c.price)} · {c.lessons} lectures · {c.students} students
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                <Link to={`/instructor/courses/${c._id}/edit`} style={{ textDecoration: "none" }}><Button variant="ghost">Edit</Button></Link>
                <Link to={`/instructor/courses/${c._id}/lectures`} style={{ textDecoration: "none" }}><Button variant="ghost">Lectures</Button></Link>
                <Link to={`/instructor/courses/${c._id}/preview`} style={{ textDecoration: "none" }}><Button variant="ghost">Preview</Button></Link>
                {c.isPublished ? (
                  <Button variant="ghost" disabled={busyId === c._id} onClick={() => act(c, unpublishInstructorCourse, "Moved to drafts")}>Unpublish</Button>
                ) : (
                  <Button disabled={busyId === c._id} onClick={() => act(c, publishInstructorCourse, "Course published")}>Publish</Button>
                )}
                <Button variant="danger" disabled={busyId === c._id} onClick={() => remove(c)}>Delete</Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Pager page={page} pages={data.pages} onChange={setPage} />
    </div>
  );
}
