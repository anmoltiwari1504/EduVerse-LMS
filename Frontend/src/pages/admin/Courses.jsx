import { useCallback, useEffect, useState } from "react";
import { PageHeader, Toolbar, Card, Badge, Btn, Modal, Input, SelectField, TextArea, Notice, Pager, T, money, errMsg } from "./ui";
import { toast } from "react-toastify";
import API from "../../services/api";
import { fileUrl } from "../../utils/session";
import ImageCropModal from "../../components/ImageCropModal";
import { listAdminCourses, createAdminCourse, updateAdminCourse, uploadAdminCourseThumbnail, publishAdminCourse, unpublishAdminCourse, deleteAdminCourse } from "../../services/adminPhase5Service";

const EMPTY = { title: "", description: "", instructorId: "", category: "", level: "Beginner", price: 2999, duration: "", isPublished: false };

// Course catalogue from the database. Suspension and restoring happen in Course review.
export default function Courses() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ courses: [], pages: 1, total: 0, categories: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [instructors, setInstructors] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [thumbnailFile, setThumbnailFile] = useState(null);
  const [thumbnailPreview, setThumbnailPreview] = useState("");
  const [cropState, setCropState] = useState(null); // { file, courseId?: string }
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [refresh, setRefresh] = useState(0);

  const load = useCallback(() => {
    setLoading(true);
    return listAdminCourses({ search: search.trim() || undefined, status: status || undefined, page, limit: 12 })
      .then((d) => { setData({ courses: d.courses || [], pages: d.pages || 1, total: d.total || 0, categories: d.categories || [] }); setError(""); })
      .catch((e) => setError(errMsg(e, "Could not load courses")))
      .finally(() => setLoading(false));
  }, [search, status, page]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load, refresh]);

  const loadInstructors = useCallback(() => {
    API.get("/anmol/instructors", { params: { status: "active", limit: 100 } })
      .then((r) => setInstructors(r.data?.instructors || []))
      .catch(() => setInstructors([]));
  }, []);

  useEffect(() => {
    loadInstructors();
  }, [loadInstructors]);

  const togglePublish = async (c) => {
    try {
      if (c.isPublished) await unpublishAdminCourse(c._id);
      else await publishAdminCourse(c._id);
      toast.success(c.isPublished ? "Course unpublished" : "Course published");
      setRefresh((n) => n + 1);
    } catch (e) {
      toast.error(errMsg(e, "Could not change publication"));
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete “${c.title}”? Courses with enrolments cannot be deleted.`)) return;
    try {
      await deleteAdminCourse(c._id);
      toast.success("Course deleted");
      setRefresh((n) => n + 1);
    } catch (e) {
      toast.error(errMsg(e, "Could not delete course"));
    }
  };

  const clearThumbnail = () => {
    if (thumbnailPreview) URL.revokeObjectURL(thumbnailPreview);
    setThumbnailFile(null);
    setThumbnailPreview("");
  };

  const handleThumbnailChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCropState({ file });
  };

  const handleExistingPhotoPick = (courseId, e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCropState({ file, courseId });
  };

  const handleCropConfirm = async (croppedFile) => {
    const targetCourseId = cropState?.courseId;
    setCropState(null);
    if (targetCourseId) {
      try {
        await uploadAdminCourseThumbnail(targetCourseId, croppedFile);
        toast.success("Course photo updated");
        setRefresh((n) => n + 1);
      } catch (e) {
        toast.error(errMsg(e, "Could not upload course photo"));
      }
      return;
    }
    if (thumbnailPreview) URL.revokeObjectURL(thumbnailPreview);
    setThumbnailFile(croppedFile);
    setThumbnailPreview(URL.createObjectURL(croppedFile));
  };

  const saveCourse = async () => {
    setSaving(true); setFormError("");
    try {
      const body = { ...form, price: Number(form.price), instructorId: form.instructorId || undefined };
      if (!body.instructorId) delete body.instructorId;
      let courseId = editingId;
      if (editingId) {
        await updateAdminCourse(editingId, body);
      } else {
        const created = await createAdminCourse(body);
        courseId = created?.course?._id;
      }
      if (thumbnailFile && courseId) {
        await uploadAdminCourseThumbnail(courseId, thumbnailFile);
      }
      toast.success(editingId ? "Course updated" : "Course created");
      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY);
      clearThumbnail();
      setRefresh((n) => n + 1);
    } catch (e) {
      setFormError(errMsg(e, editingId ? "Could not update course" : "Could not create course"));
    } finally {
      setSaving(false);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY);
    setFormError("");
    clearThumbnail();
    loadInstructors();
    setShowForm(true);
  };

  const openEdit = (c) => {
    setEditingId(c._id);
    setForm({
      title: c.title || "",
      description: c.description || "",
      instructorId: c.instructorId || "",
      category: c.category || "",
      level: c.level || "Beginner",
      price: c.price ?? 0,
      duration: c.duration || "",
      isPublished: !!c.isPublished,
    });
    setFormError("");
    clearThumbnail();
    loadInstructors();
    setShowForm(true);
  };

  return (
    <>
      <PageHeader title="Courses" subtitle="Create, publish and organise the course catalogue."
        actions={<Btn onClick={openCreate}>+ Add course</Btn>} />
      <Toolbar>
        <Input placeholder="Search title or instructor" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} />
        <SelectField value={status} onChange={(v) => { setPage(1); setStatus(v); }}
          options={[{ value: "", label: "All status" }, { value: "published", label: "Published" }, { value: "draft", label: "Draft" }]} />
      </Toolbar>
      {error && <Notice>{error}</Notice>}
      {loading && <Card><div style={{ color: T.muted }}>Loading courses…</div></Card>}
      {!loading && data.courses.length === 0 && <Card><div style={{ color: T.muted }}>No courses match these filters.</div></Card>}

      <div className="adm-grid-cards rs-auto-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: "1rem" }}>
        {data.courses.map((c) => (
          <Card key={c._id} pad="0" hover style={{ overflow: "hidden" }}>
            <div style={{ aspectRatio: "16/9", position: "relative", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,rgba(15, 118, 110,0.15),rgba(45, 212, 191,0.1))" }}>
              {c.thumbnail ? <img src={fileUrl(c.thumbnail)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span style={{ fontSize: "2.5rem", opacity: 0.4 }}>📚</span>}
              <span style={{ position: "absolute", top: 10, left: 10, padding: "0.25rem 0.6rem", borderRadius: 6, background: "rgba(10,10,18,0.8)", fontSize: "0.7rem", fontWeight: 600, color: T.accentSoft }}>{c.category || "General"}</span>
              <span style={{ position: "absolute", top: 10, right: 10 }}><Badge>{c.moderationStatus === "suspended" ? "suspended" : c.isPublished ? "published" : "draft"}</Badge></span>
            </div>
            <div style={{ padding: "1.2rem" }}>
              <div style={{ fontSize: "0.75rem", color: T.muted, marginBottom: 4 }}>👤 {c.instructor}</div>
              <div style={{ fontWeight: 600, fontSize: "1rem", lineHeight: 1.4, marginBottom: "0.8rem", minHeight: "2.8em" }}>{c.title}</div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <span style={{ color: T.muted, fontSize: "0.78rem" }}>{c.duration || "—"} · {c.students} students · {c.lessons} lessons</span>
                <span style={{ fontSize: "1.1rem", fontWeight: 700, color: T.accent }}>{money(c.price)}</span>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Btn small variant={c.isPublished ? "ghost" : "primary"} disabled={c.moderationStatus === "suspended"} onClick={() => togglePublish(c)} style={{ flex: 1, justifyContent: "center" }}>
                  {c.isPublished ? "Unpublish" : "Publish"}
                </Btn>
                <Btn small variant="ghost" onClick={() => openEdit(c)}>Edit</Btn>
                <label style={{ cursor: "pointer", padding: "0.35rem 0.65rem", borderRadius: 8, border: `1px solid ${T.border}`, fontSize: "0.78rem", color: T.muted, display: "inline-flex", alignItems: "center" }}>
                  Photo
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => handleExistingPhotoPick(c._id, e)} style={{ display: "none" }} />
                </label>
                <Btn small variant="danger" onClick={() => remove(c)}>Delete</Btn>
              </div>
            </div>
          </Card>
        ))}
      </div>
      <div style={{ marginTop: 12 }}><Pager page={page} pages={data.pages} total={data.total} onChange={setPage} /></div>

      {showForm && (
        <Modal title={editingId ? "Edit course" : "Add new course"} onClose={() => { clearThumbnail(); setShowForm(false); }}
          footer={<><Btn variant="ghost" onClick={() => { clearThumbnail(); setShowForm(false); }}>Cancel</Btn><Btn onClick={saveCourse} disabled={saving}>{saving ? (editingId ? "Saving…" : "Creating…") : (editingId ? "Save changes" : "Create course")}</Btn></>}>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            {formError && <Notice>{formError}</Notice>}
            <Input label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <TextArea label="Description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <div>
              <span style={{ display: "block", fontSize: "0.78rem", color: T.muted, marginBottom: 6, fontWeight: 500 }}>Course Photo (Thumbnail)</span>
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={handleThumbnailChange} style={{ fontSize: "0.82rem", color: T.muted }} />
                {thumbnailPreview && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <img src={thumbnailPreview} alt="Thumbnail preview" style={{ width: 88, height: 50, objectFit: "cover", borderRadius: 6, border: `1px solid ${T.border}` }} />
                    <Btn small variant="ghost" type="button" onClick={clearThumbnail}>Remove</Btn>
                  </div>
                )}
              </div>
            </div>
            <SelectField label="Instructor" value={form.instructorId} onChange={(v) => setForm({ ...form, instructorId: v })}
              options={[
                { value: "", label: instructors.length ? "Choose an approved instructor" : "No approved instructors yet (add one in Users/Instructors)" },
                ...instructors.map((i) => ({ value: i._id, label: `${i.firstname} ${i.lastname}` })),
              ]} />
            <div className="rs-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.9rem" }}>
              <Input label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              <SelectField label="Level" value={form.level} onChange={(v) => setForm({ ...form, level: v })}
                options={["Beginner", "Intermediate", "Advanced"].map((l) => ({ value: l, label: l }))} />
              <Input label="Price (₹)" type="number" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
              <Input label="Duration" placeholder="e.g. 40 hrs" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} />
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: "0.85rem" }}>
              <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} /> Publish immediately (needs at least one lecture)
            </label>
          </div>
        </Modal>
      )}
      {cropState && (
        <ImageCropModal
          file={cropState.file}
          aspect={16 / 9}
          round={false}
          title="Adjust course thumbnail"
          onCancel={() => setCropState(null)}
          onConfirm={handleCropConfirm}
        />
      )}
    </>
  );
}
