import { useCallback, useEffect, useRef, useState } from "react";
import { getPage, savePageContent } from "../../services/smartbookService";
import { docToDom, domToDoc, emptyDoc } from "./richText";

const DEBOUNCE_MS = 1500;
const STATUS_TEXT = {
  editing: "Editing…",
  saving: "Saving…",
  saved: "All changes saved",
  failed: "Save failed. Your text is still here.",
  conflict: "This page was changed somewhere else.",
};

const currentBlock = (root) => {
  let node = window.getSelection()?.anchorNode || null;
  while (node && node.parentNode !== root) node = node.parentNode;
  return node && node !== root ? node : null;
};

const placeCaret = (el) => {
  const range = document.createRange();
  range.setStart(el, 0);
  range.collapse(true);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
};

// Rich-text page editor. Stores only the block JSON produced by richText.js.
// Autosaves 1.5 s after the last edit; saves are serialized; a 409 means someone else saved first.
export default function PageEditor({ pageId, content, revision, prefs }) {
  const rootRef = useRef(null);
  const revisionRef = useRef(revision ?? 0);
  const snapshotRef = useRef(content || emptyDoc());
  const timerRef = useRef(null);
  const inFlightRef = useRef(false);
  const conflictRef = useRef(false);
  const editVersionRef = useRef(0);
  const savedVersionRef = useRef(0);
  const flushRef = useRef(null);
  const [status, setStatus] = useState("saved");
  const [conflict, setConflict] = useState(null);
  const [error, setError] = useState("");

  const schedule = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => flushRef.current?.(), DEBOUNCE_MS);
  }, []);

  const flush = useCallback(async () => {
    clearTimeout(timerRef.current);
    if (inFlightRef.current || conflictRef.current || !rootRef.current) return;
    const sentVersion = editVersionRef.current;
    if (sentVersion === savedVersionRef.current) return;
    inFlightRef.current = true;
    setStatus("saving");
    snapshotRef.current = domToDoc(rootRef.current);
    try {
      const res = await savePageContent(pageId, snapshotRef.current, revisionRef.current);
      revisionRef.current = res.revision;
      savedVersionRef.current = sentVersion;
      setError("");
      if (editVersionRef.current === sentVersion) setStatus("saved");
      else {
        setStatus("editing");
        schedule();
      }
    } catch (err) {
      if (err.response?.status === 409) {
        conflictRef.current = true;
        setConflict({ currentRevision: err.response.data?.currentRevision });
        setStatus("conflict");
      } else {
        setError(err.response?.data?.message || "Network problem.");
        setStatus("failed");
      }
    } finally {
      inFlightRef.current = false;
    }
  }, [pageId, schedule]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  // Mount: render the stored blocks into the editable area (DOM is written by us, never from raw HTML).
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    try {
      document.execCommand("defaultParagraphSeparator", false, "p");
      document.execCommand("styleWithCSS", false, true);
    } catch {
      /* ignore: older engines */
    }
    docToDom(content || emptyDoc(), root);
    const retryOnline = () => flushRef.current?.();
    window.addEventListener("online", retryOnline);
    return () => {
      window.removeEventListener("online", retryOnline);
      clearTimeout(timerRef.current);
      // Best-effort save of anything typed in the last second before leaving the page.
      if (!conflictRef.current && editVersionRef.current !== savedVersionRef.current) {
        savePageContent(pageId, snapshotRef.current, revisionRef.current).catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Warn before closing the tab while edits are not saved.
  useEffect(() => {
    if (status === "saved") return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);

  const onInput = () => {
    editVersionRef.current += 1;
    if (!conflictRef.current) {
      setStatus("editing");
      schedule();
    }
  };

  const onPaste = (e) => {
    e.preventDefault();
    const text = e.clipboardData.getData("text/plain");
    document.execCommand("insertText", false, text);
    onInput();
  };

  const onRootClick = (e) => {
    const li = e.target.closest?.("ul[data-checklist] > li");
    if (!li) return;
    const rect = li.getBoundingClientRect();
    if (e.clientX - rect.left < 26) {
      li.setAttribute("data-checked", li.getAttribute("data-checked") === "true" ? "false" : "true");
      onInput();
    }
  };

  const exec = (cmd, value) => {
    rootRef.current?.focus();
    document.execCommand(cmd, false, value);
    onInput();
  };

  const addLink = () => {
    const raw = window.prompt("Link address (https://…)");
    if (!raw) return;
    try {
      const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("bad");
      exec("createLink", url.href);
    } catch {
      setError("Only http and https links are allowed.");
    }
  };

  const addChecklist = () => {
    const root = rootRef.current;
    const ul = document.createElement("ul");
    ul.setAttribute("data-checklist", "");
    const li = document.createElement("li");
    li.setAttribute("data-checked", "false");
    li.appendChild(document.createElement("br"));
    ul.appendChild(li);
    const block = currentBlock(root);
    if (block) block.after(ul);
    else root.appendChild(ul);
    root.focus();
    placeCaret(li);
    onInput();
  };

  const addDivider = () => exec("insertHorizontalRule");

  const doConflictKeep = () => {
    conflictRef.current = false;
    revisionRef.current = conflict?.currentRevision ?? revisionRef.current;
    setConflict(null);
    flush();
  };

  const doConflictLoad = async () => {
    const dirty = editVersionRef.current !== savedVersionRef.current;
    if (dirty && !window.confirm("Discard your unsaved edits and load the latest saved version?")) return;
    try {
      const res = await getPage(pageId);
      docToDom(res.page.content || emptyDoc(), rootRef.current);
      revisionRef.current = res.page.revision;
      editVersionRef.current = 0;
      savedVersionRef.current = 0;
      conflictRef.current = false;
      setConflict(null);
      setError("");
      setStatus("saved");
    } catch (err) {
      setError(err.response?.data?.message || "Could not load the latest version.");
    }
  };

  const keepFocus = (e) => e.preventDefault();
  const dirty = status !== "saved";
  const style = prefs
    ? {
        "--sb-doc-bg": prefs.pageBackground === "white" ? "#FFFFFF" : prefs.pageBackground === "midnight" ? "#10232C" : "#FCFBF7",
        "--sb-doc-color": prefs.textColor,
        "--sb-doc-font": prefs.fontFamily === "serif" ? "Georgia, serif" : prefs.fontFamily === "mono" ? "ui-monospace, monospace" : "var(--font-sans)",
        "--sb-doc-size": `${prefs.fontSize}px`,
      }
    : undefined;

  return (
    <div className="sb-editor" style={style}>
      <div className="sb-toolbar" role="toolbar" aria-label="Formatting">
        <button type="button" aria-label="Undo" title="Undo" onMouseDown={keepFocus} onClick={() => exec("undo")}>↶</button>
        <button type="button" aria-label="Redo" title="Redo" onMouseDown={keepFocus} onClick={() => exec("redo")}>↷</button>
        <button type="button" aria-label="Bold" title="Bold" onMouseDown={keepFocus} onClick={() => exec("bold")}><b>B</b></button>
        <button type="button" aria-label="Italic" title="Italic" onMouseDown={keepFocus} onClick={() => exec("italic")}><i>I</i></button>
        <button type="button" aria-label="Underline" title="Underline" onMouseDown={keepFocus} onClick={() => exec("underline")}><u>U</u></button>
        <button type="button" aria-label="Heading 1" title="Heading 1" onMouseDown={keepFocus} onClick={() => exec("formatBlock", "<h1>")}>H1</button>
        <button type="button" aria-label="Heading 2" title="Heading 2" onMouseDown={keepFocus} onClick={() => exec("formatBlock", "<h2>")}>H2</button>
        <button type="button" aria-label="Heading 3" title="Heading 3" onMouseDown={keepFocus} onClick={() => exec("formatBlock", "<h3>")}>H3</button>
        <button type="button" aria-label="Paragraph" title="Paragraph" onMouseDown={keepFocus} onClick={() => exec("formatBlock", "<p>")}>¶</button>
        <button type="button" aria-label="Bulleted list" title="Bullet list" onMouseDown={keepFocus} onClick={() => exec("insertUnorderedList")}>• List</button>
        <button type="button" aria-label="Numbered list" title="Numbered list" onMouseDown={keepFocus} onClick={() => exec("insertOrderedList")}>1. List</button>
        <button type="button" aria-label="Checklist" title="Checklist" onMouseDown={keepFocus} onClick={addChecklist}>☑ Task</button>
        <button type="button" aria-label="Align left" title="Align left" onMouseDown={keepFocus} onClick={() => exec("justifyLeft")}>⫷</button>
        <button type="button" aria-label="Align center" title="Align center" onMouseDown={keepFocus} onClick={() => exec("justifyCenter")}>≡</button>
        <button type="button" aria-label="Align right" title="Align right" onMouseDown={keepFocus} onClick={() => exec("justifyRight")}>⫸</button>
        <button type="button" aria-label="Divider" title="Divider" onMouseDown={keepFocus} onClick={addDivider}>―</button>
        <button type="button" aria-label="Link" title="Link" onMouseDown={keepFocus} onClick={addLink}>🔗</button>
        <label className="sb-color" title="Text color">
          <span className="sb-visually-hidden">Text color</span>
          <input type="color" aria-label="Text color" defaultValue="#0F766E" onChange={(e) => exec("foreColor", e.target.value)} />
        </label>
        <label className="sb-color" title="Highlight color">
          <span className="sb-visually-hidden">Highlight color</span>
          <input type="color" aria-label="Highlight color" defaultValue={prefs?.highlightColor || "#fef08a"} onChange={(e) => exec("hiliteColor", e.target.value)} />
        </label>
        <button type="button" aria-label="Clear formatting" title="Clear formatting" onMouseDown={keepFocus} onClick={() => exec("removeFormat")}>Clear</button>
        <button
          type="button"
          className="sb-toolbar-save"
          disabled={status === "saving"}
          onClick={() => flush()}
        >
          {status === "saving" ? "Saving…" : "Save"}
        </button>
      </div>

      {conflict && (
        <div role="alert" className="sb-banner sb-banner--warn">
          <p>{STATUS_TEXT.conflict} Choose which version to keep.</p>
          <div className="sb-banner-actions">
            <button type="button" onClick={doConflictKeep}>Keep my version</button>
            <button type="button" className="sb-secondary" onClick={doConflictLoad}>Load latest version</button>
          </div>
        </div>
      )}
      {status === "failed" && !conflict && (
        <div role="alert" className="sb-banner sb-banner--warn">
          <p>{error || STATUS_TEXT.failed}</p>
          <div className="sb-banner-actions">
            <button type="button" onClick={() => flush()}>Retry save</button>
          </div>
        </div>
      )}

      <div
        ref={rootRef}
        className="sb-doc"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Page content"
        spellCheck
        onInput={onInput}
        onPaste={onPaste}
        onClick={onRootClick}
      />
      <div className="sb-save-row">
        <p className={`sb-save-status is-${status}`} aria-live="polite">
          {dirty || status === "saved" ? STATUS_TEXT[status] : ""}
        </p>
        <span className="sb-muted" style={{ fontSize: "0.78rem" }}>Auto-saved to your EduVerse account</span>
      </div>
    </div>
  );
}
