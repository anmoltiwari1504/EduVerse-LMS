import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  getInstructorCourse, createInstructorCourse, updateInstructorCourse, publishInstructorCourse, uploadCourseThumbnail,
} from "../../services/instructorService";
import { Card, Button, Field, Message, Badge } from "./ui";
import { C, inputStyle, errorText } from "./theme";
import { fileUrl } from "../../utils/session";
import ImageCropModal from "../../components/ImageCropModal";

const LEVELS = ["Beginner", "Intermediate", "Advanced"];
const EMPTY = { title: "", description: "", category: "General", level: "Beginner", price: "0", duration: "" };
const toastOpts = { autoClose: 2000, position: "bottom-left", theme: "dark" };

// create (/instructor/courses/new) and edit (/instructor/courses/:courseId/edit)
export default function CourseEditor() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const editing = !!courseId;
  const [form, setForm] = useState(EMPTY);
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [thumbBusy, setThumbBusy] = useState(false);
  const [cropFile, setCropFile] = useState(null);
  const [pendingThumb, setPendingThumb] = useState({ file: null, preview: "" });

  useEffect(() => {
    if (!editing) return;
    let alive = true;
    getInstructorCourse(courseId)
      .then((r) => {
        if (!alive) return;
        setCourse(r.course);
        setForm({
          title: r.course.title || "", description: r.course.description || "", category: r.course.category || "General",
          level: r.course.level || "Beginner", price: String(r.course.price ?? 0), duration: r.course.duration || "",
        });
      })
      .catch((err) => alive && setError(errorText(err, "Could not load this course")))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [courseId, editing]);

  // client-side checks mirror the server rules; the server is the source of truth
  const validate = () => {
    const errs = {};
    if (form.title.trim().length < 3) errs.title = "Title needs at least 3 characters";
    if (form.description.trim().length < 10) errs.description = "Description needs at least 10 characters";
    const price = Number(form.price);
    if (form.price === "" || !Number.isFinite(price) || price < 0) errs.price = "Enter a price of 0 or more (0 = free)";
    if (!LEVELS.includes(form.level)) errs.level = "Choose a level";
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const payload = () => ({
    title: form.title.trim(),
    description: form.description.trim(),
    category: form.category.trim() || "General",
    level: form.level,
    price: Number(form.price),
    duration: form.duration.trim(),
  });

  const save = async ({ publish = false } = {}) => {
    setError("");
    if (!validate()) return;
    setSaving(true);
    try {
      if (!editing) {
        // a new course is always created as a draft; upload pending thumbnail if chosen
        const r = await createInstructorCourse(payload());
        if (pendingThumb.file && r?.course?._id) {
          await uploadCourseThumbnail(r.course._id, pendingThumb.file).catch(() => {});
        }
        toast.success(publish ? "Draft created. Add a lecture, then publish." : "Draft created. Add your lectures next.", toastOpts);
        navigate(`/instructor/courses/${r.course._id}/lectures`, { replace: true });
        return;
      }
      const r = await updateInstructorCourse(courseId, payload());
      setCourse(r.course);
      if (publish) await publishInstructorCourse(courseId);
      toast.success(publish ? "Course published" : "Changes saved", toastOpts);
      if (publish) navigate("/instructor/courses");
    } catch (err) {
      setError(errorText(err, "Could not save the course"));
    } finally {
      setSaving(false);
    }
  };

  const onThumb = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Please choose an image file");
    if (file.size > 5 * 1024 * 1024) return setError("Thumbnail must be 5 MB or smaller");
    setCropFile(file);
  };

  const handleThumbCrop = async (croppedFile) => {
    setCropFile(null);
    if (!editing) {
      if (pendingThumb.preview) URL.revokeObjectURL(pendingThumb.preview);
      setPendingThumb({ file: croppedFile, preview: URL.createObjectURL(croppedFile) });
      return;
    }
    setThumbBusy(true);
    setError("");
    try {
      const r = await uploadCourseThumbnail(courseId, croppedFile);
      setCourse(r.course);
      toast.success("Thumbnail updated", toastOpts);
    } catch (err) {
      setError(errorText(err, "Thumbnail upload failed"));
    } finally {
      setThumbBusy(false);
    }
  };

  if (loading) return <p style={{ color: C.muted }}>Loading course…</p>;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 800 }}>{editing ? "Edit course" : "New course"}</h1>
          {course && <div style={{ marginTop: 6 }}><Badge tone={course.isPublished ? "live" : "draft"}>{course.isPublished ? "Published" : "Draft"}</Badge></div>}
        </div>
        {editing && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link to={`/instructor/courses/${courseId}/lectures`} style={{ textDecoration: "none" }}><Button variant="ghost">Lectures</Button></Link>
            <Link to={`/instructor/courses/${courseId}/preview`} style={{ textDecoration: "none" }}><Button variant="ghost">Preview</Button></Link>
          </div>
        )}
      </div>

      <Message text={error} />

      <Card>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,260px),1fr))", gap: "1rem" }}>
          <Field label="Title" hint={fieldErrors.title} style={{ gridColumn: "1 / -1" }}>
            <input aria-label="Title" value={form.title} onChange={set("title")} maxLength={120} style={inputStyle} />
          </Field>
          <Field label="Description" hint={fieldErrors.description} style={{ gridColumn: "1 / -1" }}>
            <textarea aria-label="Description" value={form.description} onChange={set("description")} rows={5} maxLength={5000} style={{ ...inputStyle, resize: "vertical" }} />
          </Field>
          <Field label="Category">
            <input aria-label="Category" value={form.category} onChange={set("category")} maxLength={60} style={inputStyle} />
          </Field>
          <Field label="Difficulty level" hint={fieldErrors.level}>
            <select aria-label="Difficulty level" value={form.level} onChange={set("level")} style={inputStyle}>
              {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </Field>
          <Field label="Price (₹)" hint={fieldErrors.price || "Use 0 for a free course"}>
            <input aria-label="Price" type="number" min="0" step="0.01" value={form.price} onChange={set("price")} style={inputStyle} />
          </Field>
          <Field label="Duration (optional)" hint="For example: 12 hours">
            <input aria-label="Duration" value={form.duration} onChange={set("duration")} maxLength={40} style={inputStyle} />
          </Field>
        </div>
      </Card>

      <Card>
        <div style={{ fontWeight: 700, marginBottom: 8 }}>Thumbnail</div>
        <div style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ width: 180, aspectRatio: "16/9", borderRadius: 10, overflow: "hidden", background: "linear-gradient(135deg,#1a1a2e,#12121f)", border: `1px solid ${C.border}` }}>
            {(pendingThumb.preview || course?.thumbnail) && (
              <img src={pendingThumb.preview || fileUrl(course.thumbnail)} alt="Course thumbnail" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            )}
          </div>
          <label style={{ ...inputStyle, width: "auto", cursor: thumbBusy ? "wait" : "pointer", display: "inline-block" }}>
            {thumbBusy ? "Uploading…" : "Upload & adjust image (JPG, PNG, WEBP, GIF)"}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={onThumb} disabled={thumbBusy} style={{ display: "none" }} />
          </label>
        </div>
      </Card>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "flex-end" }}>
        <Link to="/instructor/courses" style={{ textDecoration: "none" }}><Button variant="ghost">Back to courses</Button></Link>
        <Button variant="ghost" disabled={saving} onClick={() => save()}>{saving ? "Saving…" : "Save as draft"}</Button>
        <Button disabled={saving} onClick={() => save({ publish: true })}>Save and publish</Button>
      </div>
      <p style={{ color: "#6b7280", fontSize: "0.78rem", textAlign: "right" }}>A course needs at least one lecture before it can be published.</p>
      {cropFile && (
        <ImageCropModal
          file={cropFile}
          aspect={16 / 9}
          round={false}
          title="Adjust course thumbnail"
          onCancel={() => setCropFile(null)}
          onConfirm={handleThumbCrop}
        />
      )}
    </div>
  );
}
