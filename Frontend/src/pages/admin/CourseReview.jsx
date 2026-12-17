import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { PageHeader, Toolbar, Card, Btn, Badge, Table, Modal, SelectField, Pager, Notice, TextArea, Input, T, field, fmtDate, errMsg } from "./ui";
import {
  listModerationCourses, getModerationOverview, suspendCourse, restoreCourse, rejectCourse,
  getCourseModerationHistory, getCourseInstructor,
} from "../../services/adminPhase5Service";

const FILTERS = [
  { value: "all", label: "All courses" }, { value: "published", label: "Published" },
  { value: "draft", label: "Drafts" }, { value: "suspended", label: "Suspended" },
];
const ACTION_TITLE = { suspend: "Suspend course", reject: "Reject course", restore: "Restore course" };
const ACTION_HELP = {
  suspend: "The course is unpublished and the instructor is told why. Students stop seeing it in the catalogue.",
  reject: "The course is removed from the catalogue and the instructor is told why.",
  restore: "The suspension is lifted. The course stays unpublished until it is published again.",
};

export default function CourseReview() {
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ courses: [], pages: 1, total: 0 });
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [action, setAction] = useState(null); // { type, course }
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [history, setHistory] = useState(null); // { course, items, loading, error }
  const [instructorPanel, setInstructorPanel] = useState(null); // { course, instructor, loading, error }

  const load = useCallback(() => {
    setLoading(true);
    return listModerationCourses({ status, search: search.trim() || undefined, page, limit: 10 })
      .then((d) => { setData({ courses: d.courses || [], pages: d.pages || 1, total: d.total || 0 }); setError(""); })
      .catch((e) => setError(errMsg(e, "Could not load courses")))
      .finally(() => setLoading(false));
  }, [status, search, page]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load, refresh]);

  useEffect(() => {
    getModerationOverview().then((d) => setOverview(d.overview)).catch(() => setOverview(null));
  }, [refresh]);

  const openAction = (type, course) => { setAction({ type, course }); setReason(""); setActionError(""); };

  const submitAction = async (e) => {
    e.preventDefault();
    const { type, course } = action;
    if (type !== "restore" && reason.trim().length < 5) return setActionError("Give a reason of at least 5 characters");
    setBusy(true); setActionError("");
    try {
      if (type === "suspend") await suspendCourse(course.id, reason.trim());
      if (type === "reject") await rejectCourse(course.id, reason.trim());
      if (type === "restore") await restoreCourse(course.id, reason.trim() || undefined);
      toast.success(`${ACTION_TITLE[type]}: done`);
      setAction(null);
      setRefresh((n) => n + 1);
    } catch (err) {
      setActionError(errMsg(err, "The action could not be completed"));
    } finally {
      setBusy(false);
    }
  };

  const openHistory = async (course) => {
    setHistory({ course, items: [], loading: true, error: "" });
    try {
      const d = await getCourseModerationHistory(course.id);
      setHistory({ course, items: d.history || [], loading: false, error: "" });
    } catch (err) {
      setHistory({ course, items: [], loading: false, error: errMsg(err, "History could not be loaded") });
    }
  };

  const openInstructor = async (course) => {
    setInstructorPanel({ course, instructor: null, loading: true, error: "" });
    try {
      const d = await getCourseInstructor(course.id);
      setInstructorPanel({ course, instructor: d.instructor, loading: false, error: "" });
    } catch (err) {
      setInstructorPanel({ course, instructor: null, loading: false, error: errMsg(err, "Instructor details could not be loaded") });
    }
  };

  const rows = data.courses.map((c) => [
    <div><div style={{ fontWeight: 600 }}>{c.title}</div><div style={{ color: T.muted, fontSize: "0.76rem" }}>{c.category}</div></div>,
    <div><div>{c.instructor?.name || "—"}</div><div style={{ color: T.muted, fontSize: "0.76rem" }}>{c.instructor?.email || ""}</div></div>,
    <Badge kind={c.moderationStatus === "suspended" ? "blocked" : c.isPublished ? "published" : "draft"}>
      {c.moderationStatus === "suspended" ? "suspended" : c.isPublished ? "published" : "draft"}
    </Badge>,
    `${c.students} · ${c.lessons} lessons`,
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      <Btn small variant="ghost" onClick={() => openInstructor(c)}>Instructor</Btn>
      <Btn small variant="ghost" onClick={() => openHistory(c)}>History</Btn>
      {c.moderationStatus === "suspended"
        ? <Btn small variant="success" onClick={() => openAction("restore", c)}>Restore</Btn>
        : <>
            <Btn small variant="danger" onClick={() => openAction("suspend", c)}>Suspend</Btn>
            <Btn small variant="ghost" onClick={() => openAction("reject", c)}>Reject</Btn>
          </>}
    </div>,
  ]);

  return (
    <>
      <PageHeader title="Course review" subtitle="Suspend, restore or reject courses. Every decision is written to the audit log and the instructor is notified." />

      {overview && (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: "1rem" }}>
          <Badge kind="published">{overview.published} published</Badge>
          <Badge kind="draft">{overview.drafts} drafts</Badge>
          <Badge kind="blocked">{overview.suspended} suspended</Badge>
        </div>
      )}

      <Toolbar>
        <input className="adm-input" aria-label="Search courses" placeholder="Search title or instructor…" value={search}
          onChange={(e) => { setPage(1); setSearch(e.target.value); }} style={{ ...field, flex: "1 1 240px", maxWidth: 360 }} />
        <div style={{ minWidth: 180 }}><SelectField value={status} onChange={(v) => { setPage(1); setStatus(v); }} options={FILTERS} aria-label="Filter" /></div>
      </Toolbar>

      {error && <Notice>{error}</Notice>}
      {loading && <p role="status" style={{ color: T.muted, marginBottom: 10 }}>Loading courses…</p>}
      {!loading && !error && data.courses.length === 0 && <Card><p style={{ color: T.muted }}>No courses match these filters.</p></Card>}
      {data.courses.length > 0 && <Table columns={["Course", "Instructor", "Status", "Activity", "Actions"]} rows={rows} minWidth={920} />}
      {data.courses.length > 0 && <Card pad="0" style={{ marginTop: 0, borderTop: "none" }}><Pager page={page} pages={data.pages} total={data.total} onChange={setPage} /></Card>}

      {action && (
        <Modal title={`${ACTION_TITLE[action.type]}: ${action.course.title}`} onClose={() => !busy && setAction(null)}
          footer={<><Btn variant="ghost" onClick={() => setAction(null)} disabled={busy}>Cancel</Btn>
            <Btn type="submit" form="moderation-form" variant={action.type === "restore" ? "success" : "danger"} disabled={busy}>{busy ? "Saving…" : ACTION_TITLE[action.type]}</Btn></>}>
          <form id="moderation-form" onSubmit={submitAction} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <p style={{ color: T.muted, fontSize: "0.85rem" }}>{ACTION_HELP[action.type]}</p>
            {actionError && <Notice>{actionError}</Notice>}
            <TextArea label={action.type === "restore" ? "Note (optional)" : "Reason (shown to the instructor)"} rows={4} maxLength={1000}
              value={reason} onChange={(e) => setReason(e.target.value)} required={action.type !== "restore"} />
          </form>
        </Modal>
      )}

      {history && (
        <Modal title={`History: ${history.course.title}`} onClose={() => setHistory(null)} footer={<Btn variant="ghost" onClick={() => setHistory(null)}>Close</Btn>}>
          {history.loading && <p role="status" style={{ color: T.muted }}>Loading history…</p>}
          {history.error && <Notice>{history.error}</Notice>}
          {!history.loading && !history.error && history.items.length === 0 && <p style={{ color: T.muted }}>No moderation decisions yet.</p>}
          <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 10 }}>
            {history.items.map((h) => (
              <li key={h._id} style={{ borderLeft: `2px solid ${T.borderHi}`, paddingLeft: 12 }}>
                <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{h.summary}</div>
                <div style={{ color: T.muted, fontSize: "0.76rem" }}>{h.actorName || "Admin"} · {fmtDate(h.createdAt)}</div>
                {h.details?.reason && <div style={{ fontSize: "0.84rem", marginTop: 4 }}>Reason: {h.details.reason}</div>}
              </li>
            ))}
          </ol>
        </Modal>
      )}

      {instructorPanel && (
        <Modal title="Instructor" onClose={() => setInstructorPanel(null)} footer={<Btn variant="ghost" onClick={() => setInstructorPanel(null)}>Close</Btn>}>
          {instructorPanel.loading && <p role="status" style={{ color: T.muted }}>Loading…</p>}
          {instructorPanel.error && <Notice>{instructorPanel.error}</Notice>}
          {!instructorPanel.loading && !instructorPanel.error && !instructorPanel.instructor && <p style={{ color: T.muted }}>This course is not linked to an instructor account. Listed as: {instructorPanel.course.instructor?.name || "unknown"}.</p>}
          {instructorPanel.instructor && (
            <dl style={{ display: "grid", gridTemplateColumns: "max-content 1fr", gap: "8px 16px", fontSize: "0.9rem" }}>
              <dt style={{ color: T.muted }}>Name</dt><dd>{instructorPanel.instructor.firstname} {instructorPanel.instructor.lastname}</dd>
              <dt style={{ color: T.muted }}>Email</dt><dd>{instructorPanel.instructor.usermail}</dd>
              <dt style={{ color: T.muted }}>Account</dt><dd>{instructorPanel.instructor.status}</dd>
              <dt style={{ color: T.muted }}>Approved</dt><dd>{fmtDate(instructorPanel.instructor.approvedAt)}</dd>
              <dt style={{ color: T.muted }}>Expertise</dt><dd>{instructorPanel.instructor.expertise || "—"}</dd>
            </dl>
          )}
        </Modal>
      )}
    </>
  );
}
