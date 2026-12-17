import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  getInstructorCourse, listInstructorLectures, createInstructorLecture, updateInstructorLecture, deleteInstructorLecture,
  reorderInstructorLectures, renameInstructorSection, uploadLectureVideo,
} from "../../services/instructorService";
import { Card, Button, Badge, Field, Message } from "./ui";
import { C, inputStyle, errorText } from "./theme";

const VIDEO_TYPES = "video/mp4,video/webm,video/quicktime,video/ogg";
const MAX_VIDEO = 300 * 1024 * 1024;
const toastOpts = { autoClose: 2000, position: "bottom-left", theme: "dark" };
const BLANK = { title: "", section: "General", videoUrl: "", isFreePreview: false };

// flat outline in display order: sections in order, lectures in order inside each section
const flatten = (sections) => sections.flatMap((s) => s.lectures.map((l) => ({ ...l, section: s.title })));

export default function InstructorLectures() {
  const { courseId } = useParams();
  const [course, setCourse] = useState(null);
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newLecture, setNewLecture] = useState(BLANK);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [editDraft, setEditDraft] = useState(null);
  const [uploadingId, setUploadingId] = useState("");
  const [uploadPct, setUploadPct] = useState(0);
  const [renames, setRenames] = useState({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => Promise.all([getInstructorCourse(courseId), listInstructorLectures(courseId)])
    .then(([c, l]) => { setCourse(c.course); setSections(l.sections || []); setError(""); })
    .catch((err) => setError(errorText(err, "Could not load lectures")))
    .finally(() => setLoading(false)), [courseId]);

  useEffect(() => { load(); }, [load]);

  const flat = useMemo(() => flatten(sections), [sections]);
  const sectionNames = useMemo(() => [...new Set(["General", ...flat.map((l) => l.section)])], [flat]);

  const run = async (fn, okText) => {
    setBusy(true);
    try {
      await fn();
      if (okText) toast.success(okText, toastOpts);
      await load();
      return true;
    } catch (err) {
      toast.error(errorText(err, "Something went wrong"), toastOpts);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const addLecture = async (e) => {
    e.preventDefault();
    if (!newLecture.title.trim()) return toast.error("Give the lecture a title", toastOpts);
    setAdding(true);
    const ok = await run(() => createInstructorLecture(courseId, {
      title: newLecture.title.trim(),
      section: newLecture.section.trim() || "General",
      videoUrl: newLecture.videoUrl.trim(),
      isFreePreview: newLecture.isFreePreview,
    }), "Lecture added");
    setAdding(false);
    if (ok) setNewLecture({ ...BLANK, section: newLecture.section });
  };

  // move one lecture up or down in the flat outline; it adopts the section of the lecture it now follows
  const move = (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= flat.length) return;
    const list = [...flat];
    [list[index], list[target]] = [list[target], list[index]];
    const moved = list[target];
    const neighbour = list[target - 1] || list[target + 1];
    if (neighbour) moved.section = neighbour.section;
    const items = list.map((l, i) => ({ id: l._id, section: l.section, lectureOrder: i + 1 }));
    run(() => reorderInstructorLectures(courseId, items));
  };

  const saveEdit = () => {
    if (!editDraft.title.trim()) return toast.error("Title is required", toastOpts);
    run(() => updateInstructorLecture(editingId, {
      title: editDraft.title.trim(),
      section: editDraft.section.trim() || "General",
      videoUrl: editDraft.videoUrl.trim(),
      notes: editDraft.notes,
      isFreePreview: editDraft.isFreePreview,
    }), "Lecture saved").then((ok) => { if (ok) setEditingId(""); });
  };

  const remove = (l) => {
    if (!window.confirm(`Delete “${l.title}”? Students who finished it lose that completion.`)) return;
    run(() => deleteInstructorLecture(l._id), "Lecture deleted");
  };

  const renameSection = (from) => {
    const to = (renames[from] || "").trim();
    if (!to || to === from) return;
    run(() => renameInstructorSection(courseId, from, to), "Section renamed").then((ok) => ok && setRenames((r) => ({ ...r, [from]: "" })));
  };

  const onVideo = async (lecture, e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_VIDEO) return toast.error("Video must be 300 MB or smaller", toastOpts);
    setUploadingId(lecture._id);
    setUploadPct(0);
    try {
      await uploadLectureVideo(lecture._id, file, setUploadPct);
      toast.success("Video uploaded", toastOpts);
      await load();
    } catch (err) {
      toast.error(errorText(err, "Video upload failed"), toastOpts);
    } finally {
      setUploadingId("");
    }
  };

  const videoStatus = (l) => {
    if (l.hasUploadedVideo) return <Badge tone="live">Uploaded video</Badge>;
    if (l.videoUrl) return <Badge tone="neutral">Video link</Badge>;
    return <Badge tone="draft">No video</Badge>;
  };

  if (loading) return <p style={{ color: C.muted }}>Loading lectures…</p>;

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
        <div style={{ minWidth: 0 }}>
          <Link to="/instructor/courses" style={{ color: C.muted, fontSize: "0.82rem", textDecoration: "none" }}>← All courses</Link>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 800, marginTop: 4 }}>{course?.title || "Course"}</h1>
          <div style={{ marginTop: 6, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <Badge tone={course?.isPublished ? "live" : "draft"}>{course?.isPublished ? "Published" : "Draft"}</Badge>
            <span style={{ color: C.muted, fontSize: "0.82rem" }}>{flat.length} lectures in {sections.length} sections</span>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link to={`/instructor/courses/${courseId}/edit`} style={{ textDecoration: "none" }}><Button variant="ghost">Course details</Button></Link>
          <Link to={`/instructor/courses/${courseId}/preview`} style={{ textDecoration: "none" }}><Button variant="ghost">Preview</Button></Link>
        </div>
      </div>
      <Message text={error} />

      <Card>
        <div style={{ fontWeight: 700, marginBottom: "0.9rem" }}>Add a lecture</div>
        <form onSubmit={addLecture} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,200px),1fr))", gap: "0.9rem", alignItems: "end" }}>
          <Field label="Title">
            <input aria-label="New lecture title" value={newLecture.title} onChange={(e) => setNewLecture({ ...newLecture, title: e.target.value })} maxLength={200} style={inputStyle} />
          </Field>
          <Field label="Section">
            <input aria-label="New lecture section" list="section-names" value={newLecture.section} onChange={(e) => setNewLecture({ ...newLecture, section: e.target.value })} maxLength={100} style={inputStyle} />
            <datalist id="section-names">{sectionNames.map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
          <Field label="Video link (optional)">
            <input aria-label="New lecture video link" value={newLecture.videoUrl} onChange={(e) => setNewLecture({ ...newLecture, videoUrl: e.target.value })} placeholder="https://…" style={inputStyle} />
          </Field>
          <label style={{ display: "flex", gap: 8, alignItems: "center", color: C.muted, fontSize: "0.85rem", paddingBottom: 10 }}>
            <input type="checkbox" checked={newLecture.isFreePreview} onChange={(e) => setNewLecture({ ...newLecture, isFreePreview: e.target.checked })} />
            Free preview
          </label>
          <Button type="submit" disabled={adding || busy}>{adding ? "Adding…" : "Add lecture"}</Button>
        </form>
        <p style={{ color: "#6b7280", fontSize: "0.76rem", marginTop: 10 }}>You can upload a video file after the lecture is added.</p>
      </Card>

      {flat.length === 0 && <Card><div style={{ color: C.muted, textAlign: "center", padding: "1rem 0" }}>No lectures yet. Add the first one above.</div></Card>}

      {sections.map((section) => (
        <Card key={section.title} style={{ padding: "1rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 10 }}>
            <strong style={{ fontSize: "0.98rem" }}>{section.title} <span style={{ color: C.muted, fontWeight: 400, fontSize: "0.8rem" }}>· {section.lectures.length}</span></strong>
            <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
              <input aria-label={`Rename section ${section.title}`} placeholder="Rename section" value={renames[section.title] || ""} onChange={(e) => setRenames({ ...renames, [section.title]: e.target.value })} maxLength={100} style={{ ...inputStyle, width: 180, padding: "0.45rem 0.7rem" }} />
              <Button variant="ghost" disabled={busy} onClick={() => renameSection(section.title)}>Rename</Button>
            </div>
          </div>

          <div style={{ display: "grid", gap: 8 }}>
            {section.lectures.map((l) => {
              const index = flat.findIndex((x) => x._id === l._id);
              const editing = editingId === l._id;
              return (
                <div key={l._id} style={{ border: `1px solid ${C.border}`, borderRadius: 12, padding: "0.8rem", background: "rgba(255,255,255,0.02)" }}>
                  {editing ? (
                    <div style={{ display: "grid", gap: 8 }}>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,180px),1fr))", gap: 8 }}>
                        <input aria-label="Lecture title" value={editDraft.title} onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })} maxLength={200} style={inputStyle} />
                        <input aria-label="Lecture section" value={editDraft.section} onChange={(e) => setEditDraft({ ...editDraft, section: e.target.value })} maxLength={100} style={inputStyle} />
                        <input aria-label="Lecture video link" value={editDraft.videoUrl} onChange={(e) => setEditDraft({ ...editDraft, videoUrl: e.target.value })} placeholder="Video link (replaces uploaded video)" style={inputStyle} />
                      </div>
                      <textarea aria-label="Lecture notes" value={editDraft.notes} onChange={(e) => setEditDraft({ ...editDraft, notes: e.target.value })} maxLength={5000} rows={3} placeholder="Notes for students" style={{ ...inputStyle, resize: "vertical" }} />
                      <label style={{ display: "flex", gap: 8, alignItems: "center", color: C.muted, fontSize: "0.85rem" }}>
                        <input type="checkbox" checked={editDraft.isFreePreview} onChange={(e) => setEditDraft({ ...editDraft, isFreePreview: e.target.checked })} />
                        Free preview (visible to visitors before they buy)
                      </label>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <Button disabled={busy} onClick={saveEdit}>Save lecture</Button>
                        <Button variant="ghost" onClick={() => setEditingId("")}>Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" }}>
                      <div style={{ minWidth: 0, flex: "1 1 220px" }}>
                        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                          <span style={{ color: C.muted, fontSize: "0.8rem", minWidth: 24 }}>{index + 1}.</span>
                          <strong style={{ fontSize: "0.92rem" }}>{l.title}</strong>
                          {l.isFreePreview && <Badge tone="free">Free preview</Badge>}
                          {videoStatus(l)}
                        </div>
                        {uploadingId === l._id && (
                          <div style={{ marginTop: 6, color: C.muted, fontSize: "0.78rem" }} aria-live="polite">Uploading {uploadPct}%</div>
                        )}
                      </div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <Button variant="ghost" disabled={busy || index === 0} onClick={() => move(index, -1)} aria-label={`Move ${l.title} up`}>↑</Button>
                        <Button variant="ghost" disabled={busy || index === flat.length - 1} onClick={() => move(index, 1)} aria-label={`Move ${l.title} down`}>↓</Button>
                        <label style={{ ...inputStyle, width: "auto", padding: "0.55rem 0.8rem", cursor: uploadingId ? "wait" : "pointer", fontSize: "0.8rem" }}>
                          Upload video
                          <input type="file" accept={VIDEO_TYPES} disabled={!!uploadingId} onChange={(e) => onVideo(l, e)} style={{ display: "none" }} />
                        </label>
                        <Button variant="ghost" onClick={() => { setEditingId(l._id); setEditDraft({ title: l.title, section: l.section, videoUrl: l.videoUrl || "", notes: l.notes || "", isFreePreview: !!l.isFreePreview }); }}>Edit</Button>
                        <Button variant="danger" disabled={busy} onClick={() => remove(l)}>Delete</Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      ))}
    </div>
  );
}
