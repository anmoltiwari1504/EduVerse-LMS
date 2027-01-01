import { useCallback, useEffect, useState } from "react";
import { createNotebook, deleteNotebook, listNotebooks, updateNotebook } from "../../services/smartbookService";
import { TEMPLATES } from "./constants";

const EMPTY = { title: "", description: "", coverColor: "#0F766E", template: "blank" };
const errMsg = (e, fallback) => e?.response?.data?.message || fallback;

export default function NotebooksPanel({ onOpen }) {
  const [archived, setArchived] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);

  const [version, setVersion] = useState(0);
  const load = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let alive = true;
    listNotebooks(archived)
      .then((r) => alive && setItems(r.notebooks))
      .catch((e) => alive && setError(errMsg(e, "Could not load notebooks.")))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [archived, version]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const body = { title: form.title.trim(), description: form.description.trim(), coverColor: form.coverColor };
    try {
      if (editingId) {
        await updateNotebook(editingId, body);
      } else {
        await createNotebook({ ...body, template: form.template });
      }
      setForm(EMPTY);
      setEditingId(null);
      load();
    } catch (err) {
      setError(errMsg(err, "Could not save the notebook."));
    }
  };

  const startEdit = (nb) => {
    setEditingId(nb.id);
    setForm({ title: nb.title, description: nb.description || "", coverColor: nb.coverColor, template: nb.template });
  };

  const toggleArchive = async (nb) => {
    try {
      await updateNotebook(nb.id, { archived: !nb.archived });
      setItems((list) => list.filter((n) => n.id !== nb.id));
    } catch (err) {
      setError(errMsg(err, "Could not update the notebook."));
    }
  };

  const remove = async (nb) => {
    if (!window.confirm(`Delete "${nb.title}" and all its pages? This cannot be undone.`)) return;
    try {
      await deleteNotebook(nb.id);
      setItems((list) => list.filter((n) => n.id !== nb.id));
    } catch (err) {
      setError(errMsg(err, "Could not delete the notebook."));
    }
  };

  return (
    <div className="sb-notebooks">
      <div className="sb-toolbar-row">
        <div className="sb-tabs" role="group" aria-label="Notebook filter">
          <button type="button" className={!archived ? "is-on" : ""} aria-pressed={!archived} onClick={() => { setLoading(true); setArchived(false); }}>Active</button>
          <button type="button" className={archived ? "is-on" : ""} aria-pressed={archived} onClick={() => { setLoading(true); setArchived(true); }}>Archived</button>
        </div>
      </div>
      {error && <p role="alert" className="sb-banner sb-banner--warn">{error}</p>}

      <form className="sb-card sb-form" onSubmit={submit} aria-label={editingId ? "Edit notebook" : "New notebook"}>
        <h3 className="sb-subtitle">{editingId ? "Edit notebook" : "New notebook"}</h3>
        <label>Title
          <input required maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </label>
        <label>Description
          <input maxLength={500} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <div className="sb-form-row">
          <label>Cover color
            <input type="color" value={form.coverColor} onChange={(e) => setForm({ ...form, coverColor: e.target.value })} />
          </label>
          {!editingId && (
            <label>Template
              <select value={form.template} onChange={(e) => setForm({ ...form, template: e.target.value })}>
                {TEMPLATES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
          )}
        </div>
        <div className="sb-banner-actions">
          <button type="submit">{editingId ? "Save changes" : "Create notebook"}</button>
          {editingId && <button type="button" className="sb-secondary" onClick={() => { setEditingId(null); setForm(EMPTY); }}>Cancel</button>}
        </div>
      </form>

      {loading && <p className="sb-muted">Loading…</p>}
      {!loading && items.length === 0 && (
        <p className="sb-muted">{archived ? "No archived notebooks." : "No notebooks yet. Create your first one above."}</p>
      )}
      <ul className="sb-grid">
        {items.map((nb) => (
          <li key={nb.id} className="sb-card sb-nb-card">
            <span className="sb-nb-cover" style={{ background: nb.coverColor }} aria-hidden="true" />
            <h3 className="sb-subtitle">{nb.title}</h3>
            {nb.description && <p className="sb-muted">{nb.description}</p>}
            <p className="sb-muted">{nb.pageCount ?? 0} pages · updated {new Date(nb.updatedAt).toLocaleDateString()}</p>
            <div className="sb-row-actions">
              {!nb.archived && <button type="button" onClick={() => onOpen(nb.id)}>Open</button>}
              {!nb.archived && <button type="button" className="sb-secondary" onClick={() => startEdit(nb)}>Edit</button>}
              <button type="button" className="sb-secondary" onClick={() => toggleArchive(nb)}>{nb.archived ? "Restore" : "Archive"}</button>
              <button type="button" className="sb-danger" onClick={() => remove(nb)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
