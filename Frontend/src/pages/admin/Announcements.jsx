import { useCallback, useEffect, useState } from "react";
import { PageHeader, Toolbar, Card, Table, Btn, Badge, Modal, Input, SelectField, TextArea, Notice, Pager, T, fmtDate, errMsg } from "./ui";
import { toast } from "react-toastify";
import { listAnnouncements, createAnnouncement, updateAnnouncement, setAnnouncementStatus, deleteAnnouncement, getAnnouncementHistory } from "../../services/adminPhase5Service";

const STATES = [
  { value: "all", label: "All" }, { value: "live", label: "Live" }, { value: "scheduled", label: "Scheduled" },
  { value: "draft", label: "Drafts" }, { value: "expired", label: "Expired" }, { value: "archived", label: "Archived" },
];
const AUDIENCE = [{ value: "all", label: "Everyone" }, { value: "student", label: "Students" }, { value: "instructor", label: "Instructors" }];
const EMPTY = { title: "", body: "", audience: "all", status: "draft", publishAt: "", expiresAt: "" };
const local = (v) => (v ? new Date(v).toISOString() : null);
const toInput = (v) => (v ? new Date(v).toISOString().slice(0, 16) : "");

// Platform announcements. What is shown (live, scheduled, expired) is worked out from status and dates on the server.
export default function Announcements() {
  const [state, setState] = useState("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ announcements: [], pages: 1, total: 0, counts: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null); // null | "new" | announcement
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState(null);
  const [refresh, setRefresh] = useState(0);

  const load = useCallback(() => {
    setLoading(true);
    return listAnnouncements({ state, page, limit: 10 })
      .then((d) => { setData({ announcements: d.announcements || [], pages: d.pages || 1, total: d.total || 0, counts: d.counts || {} }); setError(""); })
      .catch((e) => setError(errMsg(e, "Could not load announcements")))
      .finally(() => setLoading(false));
  }, [state, page]);

  useEffect(() => { load(); }, [load, refresh]);

  const openNew = () => { setForm(EMPTY); setFormError(""); setEditing("new"); };
  const openEdit = (a) => {
    setForm({ title: a.title, body: a.body, audience: a.audience, status: a.status, publishAt: toInput(a.publishAt), expiresAt: toInput(a.expiresAt) });
    setFormError("");
    setEditing(a);
  };

  const save = async () => {
    setSaving(true); setFormError("");
    const body = { title: form.title, body: form.body, audience: form.audience,
      publishAt: local(form.publishAt), expiresAt: local(form.expiresAt) };
    try {
      if (editing === "new") await createAnnouncement({ ...body, status: form.status });
      else await updateAnnouncement(editing.id, body);
      toast.success(editing === "new" ? "Announcement saved" : "Announcement updated");
      setEditing(null);
      setRefresh((n) => n + 1);
    } catch (e) {
      setFormError(errMsg(e, "Could not save announcement"));
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (a, status) => {
    try {
      await setAnnouncementStatus(a.id, status);
      toast.success(`Announcement ${status}`);
      setRefresh((n) => n + 1);
    } catch (e) {
      toast.error(errMsg(e, "Could not change status"));
    }
  };

  const remove = async (a) => {
    if (!window.confirm(`Delete “${a.title}”? This cannot be undone.`)) return;
    try {
      await deleteAnnouncement(a.id);
      toast.success("Announcement deleted");
      setRefresh((n) => n + 1);
    } catch (e) {
      toast.error(errMsg(e, "Could not delete announcement"));
    }
  };

  const openHistory = async (a) => {
    try {
      const d = await getAnnouncementHistory(a.id);
      setHistory({ title: a.title, items: d.history || [] });
    } catch (e) {
      toast.error(errMsg(e, "Could not load history"));
    }
  };

  const rows = data.announcements.map((a) => [
    <div><div style={{ fontWeight: 600 }}>{a.title}</div><div style={{ fontSize: "0.75rem", color: T.muted }}>{a.body.slice(0, 90)}{a.body.length > 90 ? "…" : ""}</div></div>,
    AUDIENCE.find((x) => x.value === a.audience)?.label,
    <Badge>{a.state}</Badge>,
    <span style={{ color: T.muted, fontSize: "0.8rem" }}>{a.publishAt ? `From ${fmtDate(a.publishAt)}` : a.publishedAt ? `Published ${fmtDate(a.publishedAt)}` : "Not published"}{a.expiresAt ? ` · until ${fmtDate(a.expiresAt)}` : ""}</span>,
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      <Btn small variant="ghost" onClick={() => openEdit(a)}>Edit</Btn>
      {a.status !== "published" && a.status !== "archived" && <Btn small onClick={() => setStatus(a, "published")}>Publish</Btn>}
      {a.status === "published" && <Btn small variant="ghost" onClick={() => setStatus(a, "draft")}>Unpublish</Btn>}
      {a.status !== "archived" && <Btn small variant="ghost" onClick={() => setStatus(a, "archived")}>Archive</Btn>}
      {a.status !== "published" && <Btn small variant="danger" onClick={() => remove(a)}>Delete</Btn>}
      <Btn small variant="ghost" onClick={() => openHistory(a)}>History</Btn>
    </div>,
  ]);

  return (
    <>
      <PageHeader title="Announcements" subtitle="Notices shown on student and instructor dashboards."
        actions={<Btn onClick={openNew}>+ New announcement</Btn>} />
      <Toolbar>
        {STATES.map((s) => (
          <Btn key={s.value} small variant={state === s.value ? "primary" : "ghost"} onClick={() => { setPage(1); setState(s.value); }}>
            {s.label}{data.counts && s.value !== "all" && data.counts[s.value] !== undefined ? ` (${data.counts[s.value]})` : ""}
          </Btn>
        ))}
      </Toolbar>
      {error && <Notice>{error}</Notice>}
      {loading ? <Card><div style={{ color: T.muted }}>Loading announcements…</div></Card>
        : data.announcements.length === 0 ? <Card><div style={{ color: T.muted }}>No announcements in this view.</div></Card>
        : <Table columns={["Announcement", "Audience", "State", "Schedule", "Actions"]} rows={rows} minWidth={860} />}
      <div style={{ marginTop: 12 }}><Pager page={page} pages={data.pages} total={data.total} onChange={setPage} /></div>

      {editing && (
        <Modal title={editing === "new" ? "New announcement" : "Edit announcement"} onClose={() => setEditing(null)}
          footer={<><Btn variant="ghost" onClick={() => setEditing(null)}>Cancel</Btn><Btn onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</Btn></>}>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            {formError && <Notice>{formError}</Notice>}
            <Input label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <TextArea label="Message" rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            <SelectField label="Audience" value={form.audience} onChange={(v) => setForm({ ...form, audience: v })} options={AUDIENCE} />
            <div className="rs-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.8rem" }}>
              <Input label="Show from (optional)" type="datetime-local" value={form.publishAt} onChange={(e) => setForm({ ...form, publishAt: e.target.value })} />
              <Input label="Show until (optional)" type="datetime-local" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
            </div>
            {editing === "new" && (
              <SelectField label="Start as" value={form.status} onChange={(v) => setForm({ ...form, status: v })}
                options={[{ value: "draft", label: "Draft (not shown)" }, { value: "published", label: "Published (shown on the Show-from time)" }]} />
            )}
          </div>
        </Modal>
      )}

      {history && (
        <Modal title={`History: ${history.title}`} onClose={() => setHistory(null)} footer={<Btn variant="ghost" onClick={() => setHistory(null)}>Close</Btn>}>
          {history.items.length === 0 ? <div style={{ color: T.muted }}>No history yet.</div> : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              {history.items.map((h) => (
                <li key={h._id} style={{ fontSize: "0.85rem", borderBottom: `1px solid ${T.border}`, paddingBottom: 6 }}>
                  <div>{h.summary}</div>
                  <div style={{ color: T.muted, fontSize: "0.75rem" }}>{h.actorName} · {fmtDate(h.createdAt)}</div>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
    </>
  );
}
