import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { createPage, deletePage, getNotebook, getPage, renamePage, reorderPages } from "../../services/smartbookService";
import Book2DFallback from "./Book2DFallback";
import PageEditor from "./PageEditor";
import { webglAvailable } from "./webgl";

const Book3D = lazy(() => import("./Book3D"));
const errMsg = (e, fallback) => e?.response?.data?.message || fallback;

// One notebook: page list on the left, the 3D book and the rich-text editor on the right.
export default function NotebookView({ notebookId, prefs, onBack }) {
  const [notebook, setNotebook] = useState(null);
  const [pages, setPages] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [page, setPage] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [lastDir, setLastDir] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const has3D = webglAvailable();

  useEffect(() => {
    let alive = true;
    getNotebook(notebookId)
      .then((r) => {
        if (!alive) return;
        setNotebook(r.notebook);
        setPages(r.pages);
        setActiveId(r.pages[0]?.id ?? null);
      })
      .catch((e) => alive && setError(errMsg(e, "Could not open this notebook.")))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [notebookId]);

  useEffect(() => {
    if (!activeId) return undefined;
    let alive = true;
    getPage(activeId)
      .then((r) => alive && setPage(r.page))
      .catch((e) => alive && setError(errMsg(e, "Could not load this page.")));
    return () => {
      alive = false;
    };
  }, [activeId]);

  const pageIndex = Math.max(0, pages.findIndex((p) => p.id === activeId));
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  const selectPage = (id) => {
    const next = pages.findIndex((p) => p.id === id);
    if (next >= 0) setLastDir(next >= pageIndex ? 1 : -1);
    setPage(null);
    setActiveId(id);
  };

  const turn = useCallback(
    (dir) => {
      const next = pages[pageIndex + dir];
      if (!next) return;
      setLastDir(dir);
      setPage(null);
      setActiveId(next.id);
    },
    [pages, pageIndex],
  );

  // Arrow keys turn pages only when the book is open and focus is not inside the editor or a form field.
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.target.closest?.('[contenteditable="true"], input, textarea, select')) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") turn(1);
      if (e.key === "ArrowLeft") turn(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, close, turn]);

  const addPage = async (e) => {
    e.preventDefault();
    try {
      const r = await createPage(notebookId, newTitle.trim() || undefined);
      setPages((p) => [...p, r.page]);
      setNewTitle("");
      selectPage(r.page.id);
    } catch (err) {
      setError(errMsg(err, "Could not add the page."));
    }
  };

  const saveRename = async (id) => {
    const title = renameValue.trim();
    if (!title) return;
    try {
      const r = await renamePage(id, title);
      setPages((list) => list.map((p) => (p.id === id ? { ...p, title: r.page.title } : p)));
      if (page?.id === id) setPage((pg) => ({ ...pg, title: r.page.title }));
      setRenamingId(null);
    } catch (err) {
      setError(errMsg(err, "Could not rename the page."));
    }
  };

  const movePage = async (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= pages.length) return;
    const previous = pages;
    const next = [...pages];
    [next[index], next[target]] = [next[target], next[index]];
    setPages(next);
    try {
      await reorderPages(notebookId, next.map((p) => p.id));
    } catch (err) {
      setPages(previous);
      setError(errMsg(err, "Could not reorder pages."));
    }
  };

  const removePage = async (id) => {
    if (!window.confirm("Delete this page? This cannot be undone.")) return;
    try {
      await deletePage(id);
      const remaining = pages.filter((p) => p.id !== id);
      setPages(remaining);
      if (activeId === id) {
        setPage(null);
        setActiveId(remaining[0]?.id ?? null);
      }
    } catch (err) {
      setError(errMsg(err, "Could not delete the page."));
    }
  };

  if (loading) return <p className="sb-muted">Loading notebook…</p>;
  if (!notebook) return <p role="alert" className="sb-banner sb-banner--warn">{error || "Notebook not found."}</p>;

  const total = pages.length;
  return (
    <section className="sb-notebook" aria-label={`Notebook ${notebook.title}`}>
      <div className="sb-notebook-head">
        <button type="button" className="sb-secondary" onClick={onBack}>← All notebooks</button>
        <h2 className="sb-section-title">{notebook.title}</h2>
      </div>
      {error && (
        <p role="alert" className="sb-banner sb-banner--warn">
          {error} <button type="button" className="sb-link" onClick={() => setError("")}>Dismiss</button>
        </p>
      )}

      <div className="sb-stage">
        <div className="sb-book-area">
          {has3D ? (
            <Suspense fallback={<div className="sb-loading">Loading notebook…</div>}>
              <Book3D isOpen={isOpen} pageIndex={pageIndex} lastDir={lastDir} onOpen={open} coverColor={notebook.coverColor} />
            </Suspense>
          ) : (
            <Book2DFallback isOpen={isOpen} onOpen={open} pageLabel={page?.title || "page"} />
          )}
        </div>

        <div className="sb-panel">
          {!isOpen && (
            <div className="sb-page">
              <h3 className="sb-page-title">Your notebook is closed</h3>
              <p className="sb-page-body">Open it to write on the pages.</p>
              <button type="button" onClick={open}>Open notebook</button>
            </div>
          )}
          {isOpen && total === 0 && <p className="sb-page-body">This notebook has no pages yet. Add one below.</p>}
          {isOpen && page && (
            <>
              <div className="sb-controls">
                <button type="button" onClick={() => turn(-1)} disabled={pageIndex === 0}>← Previous</button>
                <span className="sb-muted">Page {pageIndex + 1} of {total}</span>
                <button type="button" onClick={() => turn(1)} disabled={pageIndex >= total - 1}>Next →</button>
                <button type="button" className="sb-secondary" onClick={close}>Close</button>
              </div>
              <PageEditor
                key={page.id}
                pageId={page.id}
                content={page.content}
                revision={page.revision}
                prefs={prefs}
              />
            </>
          )}
          {isOpen && !page && total > 0 && <p className="sb-muted">Loading page…</p>}
        </div>
      </div>

      <div className="sb-pages-manage">
        <h3 className="sb-subtitle">Pages</h3>
        <ol className="sb-page-list">
          {pages.map((p, i) => (
            <li key={p.id} className={p.id === activeId ? "is-active" : ""}>
              {renamingId === p.id ? (
                <form className="sb-inline" onSubmit={(e) => { e.preventDefault(); saveRename(p.id); }}>
                  <input aria-label="Page title" value={renameValue} maxLength={200} onChange={(e) => setRenameValue(e.target.value)} />
                  <button type="submit">Save</button>
                  <button type="button" className="sb-secondary" onClick={() => setRenamingId(null)}>Cancel</button>
                </form>
              ) : (
                <>
                  <button type="button" className="sb-page-select" onClick={() => { selectPage(p.id); setIsOpen(true); }}>
                    {i + 1}. {p.title}
                  </button>
                  <span className="sb-row-actions">
                    <button type="button" aria-label={`Move ${p.title} up`} onClick={() => movePage(i, -1)} disabled={i === 0}>↑</button>
                    <button type="button" aria-label={`Move ${p.title} down`} onClick={() => movePage(i, 1)} disabled={i === total - 1}>↓</button>
                    <button type="button" onClick={() => { setRenamingId(p.id); setRenameValue(p.title); }}>Rename</button>
                    <button type="button" className="sb-danger" onClick={() => removePage(p.id)}>Delete</button>
                  </span>
                </>
              )}
            </li>
          ))}
        </ol>
        {total === 0 && <p className="sb-muted">No pages yet.</p>}
        <form className="sb-inline" onSubmit={addPage}>
          <input aria-label="New page title" placeholder="New page title (optional)" maxLength={200} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
          <button type="submit">+ Add page</button>
        </form>
      </div>
    </section>
  );
}
