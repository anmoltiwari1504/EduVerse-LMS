import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import {
  listAdminNotes,
  createAdminNote,
  updateAdminNote,
  deleteAdminNote,
} from "../../services/adminPhase5Service";
import { PageHeader, Toolbar, Card, Btn, Input, TextArea, SelectField, Modal, Badge, Notice, T, errMsg } from "./ui";

const TAGS = ["Personal", "Tasks", "Ideas", "Important", "Follow-up"];
const EMPTY = { title: "", content: "", tag: "Personal", pinned: false };

const fmtDateTime = (d) =>
  d
    ? new Date(d).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

export default function Notes() {
  const [notes, setNotes] = useState([]);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("updatedAt");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [autoSaveState, setAutoSaveState] = useState("");
  const skipFirstAutoSave = useRef(false);

  const load = useCallback(() => {
    setLoading(true);
    return listAdminNotes({ search: search.trim() || undefined })
      .then((d) => {
        setNotes(d.notes || []);
        setError("");
      })
      .catch((e) => setError(errMsg(e, "Could not load notes")))
      .finally(() => setLoading(false));
  }, [search]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const sortedNotes = useMemo(() => {
    return notes.slice().sort((a, b) => {
      if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
      const aTime = new Date(a[sortBy] || a.updatedAt || a.createdAt).getTime();
      const bTime = new Date(b[sortBy] || b.updatedAt || b.createdAt).getTime();
      return bTime - aTime;
    });
  }, [notes, sortBy]);

  // Auto-save edits when editing an existing note
  useEffect(() => {
    if (!modalOpen || !editingId) return undefined;
    if (skipFirstAutoSave.current) {
      skipFirstAutoSave.current = false;
      return undefined;
    }
    if (!form.title.trim()) return undefined;
    setAutoSaveState("Saving…");
    const t = setTimeout(() => {
      updateAdminNote(editingId, form)
        .then((res) => {
          setAutoSaveState("Saved automatically");
          if (res?.note) {
            setNotes((prev) => prev.map((n) => (n._id === editingId ? res.note : n)));
          }
        })
        .catch(() => setAutoSaveState("Auto-save failed"));
    }, 700);
    return () => clearTimeout(t);
  }, [form, modalOpen, editingId]);

  const openNew = () => {
    setEditingId(null);
    setAutoSaveState("");
    setForm(EMPTY);
    setModalOpen(true);
  };

  const openEdit = (n) => {
    skipFirstAutoSave.current = true;
    setEditingId(n._id);
    setAutoSaveState("");
    setForm({
      title: n.title || "",
      content: n.content || "",
      tag: n.tag || "Personal",
      pinned: !!n.pinned,
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.title.trim()) {
      toast.error("Please enter a note title");
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await updateAdminNote(editingId, form);
        toast.success("Note updated");
      } else {
        await createAdminNote(form);
        toast.success("Note saved");
      }
      setModalOpen(false);
      load();
    } catch (e) {
      toast.error(errMsg(e, "Could not save note"));
    } finally {
      setSaving(false);
    }
  };

  const togglePin = async (n) => {
    try {
      await updateAdminNote(n._id, { pinned: !n.pinned });
      load();
    } catch (e) {
      toast.error(errMsg(e, "Could not update pin"));
    }
  };

  const remove = async (n) => {
    if (!window.confirm(`Delete “${n.title}”?`)) return;
    try {
      await deleteAdminNote(n._id);
      toast.success("Note deleted");
      load();
    } catch (e) {
      toast.error(errMsg(e, "Could not delete note"));
    }
  };

  return (
    <>
      <PageHeader
        title="My Notepad"
        subtitle="Your private, distraction-free space for personal notes and reminders."
        actions={<Btn onClick={openNew}>+ New note</Btn>}
      />

      <Toolbar>
        <Input
          placeholder="Search notes by title, content, or tag…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <SelectField
          value={sortBy}
          onChange={setSortBy}
          options={[
            { value: "updatedAt", label: "Sort: Last modified" },
            { value: "createdAt", label: "Sort: Created date" },
          ]}
        />
      </Toolbar>

      {error && <Notice>{error}</Notice>}

      {loading ? (
        <Card><div style={{ color: T.muted }}>Loading notes…</div></Card>
      ) : sortedNotes.length === 0 ? (
        <Card>
          <div style={{ textAlign: "center", padding: "2rem 1rem", color: T.muted }}>
            No personal notes yet. Click <strong>+ New note</strong> to add one.
          </div>
        </Card>
      ) : (
        <div className="adm-grid-cards" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: "1rem" }}>
          {sortedNotes.map((n) => (
            <Card key={n._id} hover style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "0.8rem", borderColor: n.pinned ? T.borderHi : undefined }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: "0.5rem" }}>
                  <Badge>{n.tag || "Personal"}</Badge>
                  <button
                    type="button"
                    onClick={() => togglePin(n)}
                    title={n.pinned ? "Unpin note" : "Pin note"}
                    style={{ background: "transparent", border: "none", cursor: "pointer", fontSize: "1rem", opacity: n.pinned ? 1 : 0.45 }}
                  >
                    📌
                  </button>
                </div>
                <div style={{ fontWeight: 700, fontSize: "1rem", marginBottom: "0.4rem" }}>{n.title}</div>
                <div style={{ color: T.muted, fontSize: "0.85rem", lineHeight: 1.55, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                  {n.content || "—"}
                </div>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, paddingTop: "0.6rem", borderTop: `1px solid ${T.border}` }}>
                <span style={{ fontSize: "0.73rem", color: T.muted }}>Updated {fmtDateTime(n.updatedAt || n.createdAt)}</span>
                <div style={{ display: "flex", gap: 6 }}>
                  <Btn small variant="ghost" onClick={() => openEdit(n)}>Edit</Btn>
                  <Btn small variant="danger" onClick={() => remove(n)}>Delete</Btn>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {modalOpen && (
        <Modal
          title={editingId ? "Edit note" : "New personal note"}
          onClose={() => setModalOpen(false)}
          footer={
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", gap: 12 }}>
              <span style={{ fontSize: "0.78rem", color: T.muted }}>{autoSaveState}</span>
              <div style={{ display: "flex", gap: 8 }}>
                <Btn variant="ghost" onClick={() => setModalOpen(false)}>Close</Btn>
                <Btn onClick={save} disabled={saving}>{saving ? "Saving…" : "Save note"}</Btn>
              </div>
            </div>
          }
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            <Input label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Note title" />
            <SelectField
              label="Tag"
              value={form.tag}
              onChange={(v) => setForm({ ...form, tag: v })}
              options={TAGS.map((t) => ({ value: t, label: t }))}
            />
            <TextArea
              label="Description"
              rows={7}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="Write your personal notes here…"
            />
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.85rem", cursor: "pointer" }}>
              <input type="checkbox" checked={form.pinned} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} />
              Pin to top
            </label>
          </div>
        </Modal>
      )}
    </>
  );
}
