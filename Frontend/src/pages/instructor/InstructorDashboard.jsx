import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { fileUrl } from "../../utils/session";
import gsap from "gsap";
import DashboardInsights from "./Overview";
import {
  getInstructorMe, getInstructorCourses, updateInstructorProfile, uploadInstructorAvatar,
  getInstructorResources, uploadInstructorResource, deleteInstructorResource,
} from "../../services/instructorService";

const MAX_RESOURCE_BYTES = 25 * 1024 * 1024;
const RESOURCE_TYPES = ".pdf,.docx,.pptx,.xlsx,.zip,.txt";

function ResourcesPanel({ courses }) {
  const [courseId, setCourseId] = useState("");
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", file: null });
  const [fileKey, setFileKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  // default to the first course once the list arrives
  useEffect(() => {
    if (!courseId && courses.length) setCourseId(courses[0]._id);
  }, [courses, courseId]);

  useEffect(() => {
    if (!courseId) return;
    let alive = true;
    setLoading(true);
    getInstructorResources(courseId)
      .then((r) => { if (alive) setResources(r.resources || []); })
      .catch((err) => { if (alive) setMsg({ type: "error", text: err?.response?.data?.message || "Could not load resources" }); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [courseId]);

  function pickFile(e) {
    const file = e.target.files?.[0] || null;
    if (file && file.size > MAX_RESOURCE_BYTES) {
      setMsg({ type: "error", text: "File is larger than 25 MB." });
      setFileKey((k) => k + 1);
      return;
    }
    setForm((f) => ({ ...f, file }));
  }

  async function handleUpload(e) {
    e.preventDefault();
    if (!form.file) return setMsg({ type: "error", text: "Choose a file to upload." });
    if (!form.title.trim()) return setMsg({ type: "error", text: "Give the resource a title." });
    setBusy(true);
    setMsg({ type: "", text: "" });
    try {
      const r = await uploadInstructorResource(courseId, { file: form.file, title: form.title.trim(), description: form.description.trim() });
      setResources((list) => [...list, r.resource]);
      setForm({ title: "", description: "", file: null });
      setFileKey((k) => k + 1);
      setMsg({ type: "success", text: "Resource uploaded." });
    } catch (err) {
      setMsg({ type: "error", text: err?.response?.data?.message || "Upload failed" });
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("Delete this resource? Students will lose access to it.")) return;
    try {
      await deleteInstructorResource(courseId, id);
      setResources((list) => list.filter((r) => r.id !== id));
    } catch (err) {
      setMsg({ type: "error", text: err?.response?.data?.message || "Delete failed" });
    }
  }

  if (!courses.length) return null;

  return (
    <div className="id-card" style={{ padding: "1.5rem", borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface)", boxShadow: "var(--shadow-sm)", marginTop: "1.5rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", flexWrap: "wrap", marginBottom: "1rem" }}>
        <h2 style={{ fontSize: "1.1rem", fontWeight: 600 }}>Course resources</h2>
        <select value={courseId} onChange={(e) => setCourseId(e.target.value)} style={{ ...inputStyle, width: "auto", minWidth: 220 }} aria-label="Choose course">
          {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
        </select>
      </div>
      <p style={{ color: "var(--muted)", fontSize: "0.85rem", marginBottom: "1rem" }}>
        Upload PDFs, documents or zip files (up to 25 MB). Only students enrolled in this course can download them.
      </p>

      <div className="rs-split" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem", alignItems: "start" }}>
        <div>
          {loading ? <p style={{ color: "var(--muted)" }}>Loading…</p> : resources.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>No resources for this course yet.</p>
          ) : resources.map((r) => (
            <div key={r.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", padding: "0.75rem 0", borderTop: "1px solid var(--border)" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{r.title}</div>
                <div style={{ color: "var(--muted)", fontSize: "0.8rem", wordBreak: "break-all" }}>{r.fileName} · {(r.size / 1024 / 1024).toFixed(2)} MB</div>
              </div>
              <button type="button" onClick={() => handleDelete(r.id)} style={{ padding: "0.4rem 0.8rem", borderRadius: 8, border: "1px solid rgba(239,68,68,0.3)", background: "var(--danger-soft)", color: "#B91C1C", fontWeight: 600, cursor: "pointer", fontFamily: "inherit", fontSize: "0.8rem" }}>Delete</button>
            </div>
          ))}
        </div>

        <form onSubmit={handleUpload} style={{ display: "grid", gap: "0.8rem" }}>
          <div>
            <label htmlFor="res-title" style={labelStyle}>Title</label>
            <input id="res-title" value={form.title} maxLength={120} onChange={(e) => setForm({ ...form, title: e.target.value })} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="res-desc" style={labelStyle}>Description (optional)</label>
            <input id="res-desc" value={form.description} maxLength={500} onChange={(e) => setForm({ ...form, description: e.target.value })} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="res-file" style={labelStyle}>File</label>
            <input key={fileKey} id="res-file" type="file" accept={RESOURCE_TYPES} onChange={pickFile} style={{ ...inputStyle, padding: "0.5rem" }} />
          </div>
          {msg.text && <div role="status" style={{ fontSize: "0.85rem", color: msg.type === "success" ? "#a5b4fc" : "#fca5a5" }}>{msg.text}</div>}
          <button type="submit" disabled={busy} style={{ padding: "0.75rem 1.25rem", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#4f46e5,#7c3aed)", color: "#fff", fontFamily: "inherit", fontWeight: 600, cursor: busy ? "not-allowed" : "pointer", opacity: busy ? 0.7 : 1 }}>
            {busy ? "Uploading…" : "Upload resource"}
          </button>
        </form>
      </div>
    </div>
  );
}

const PROFILE_KEYS = ["firstname", "lastname", "userphone", "city", "expertise", "bio"];
const SOCIAL_KEYS = ["website", "linkedin", "github", "youtube", "twitter"];
const SOCIAL_LABELS = { website: "Website", linkedin: "LinkedIn", github: "GitHub", youtube: "YouTube", twitter: "X / Twitter" };

const inputStyle = {
  width: "100%",
  padding: "0.7rem 0.9rem",
  borderRadius: 10,
  border: "1px solid var(--border)",
  background: "var(--bg)",
  color: "var(--text)",
  fontFamily: "inherit",
  fontSize: "0.9rem",
  outline: "none",
  boxSizing: "border-box",
};
const labelStyle = { display: "block", fontSize: "0.78rem", color: "var(--muted)", marginBottom: "0.35rem", fontWeight: 500 };

function readUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

export default function InstructorDashboard() {
  const pageRef = useRef(null);
  const [user, setUser] = useState(readUser);
  const [stats, setStats] = useState({ courses: 0, published: 0, students: 0 });
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [loadError, setLoadError] = useState("");
  const [social, setSocial] = useState({});
  const [avatarBusy, setAvatarBusy] = useState(false);

  const isInstructor = Boolean(localStorage.getItem("token")) && user?.role === "instructor";

  useEffect(() => {
    if (!isInstructor) {
      setLoading(false);
      return;
    }
    Promise.all([getInstructorMe(), getInstructorCourses()])
      .then(([me, mine]) => {
        setUser(me.visiter);
        localStorage.setItem("user", JSON.stringify(me.visiter));
        setStats(me.stats || stats);
        setForm(Object.fromEntries(PROFILE_KEYS.map((k) => [k, me.visiter[k] || ""])));
        setSocial(Object.fromEntries(SOCIAL_KEYS.map((k) => [k, me.visiter.socialLinks?.[k] || ""])));
        setCourses(mine.courses || []);
      })
      .catch((err) => setLoadError(err.response?.data?.message || "Could not load your dashboard."))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // GSAP: cards slide up on open
  useEffect(() => {
    if (loading) return;
    const ctx = gsap.context(() => {
      gsap.from(".id-card", { y: 30, opacity: 0, duration: 0.6, stagger: 0.08, ease: "power3.out", clearProps: "transform,opacity" });
    }, pageRef);
    return () => ctx.revert();
  }, [loading]);

  function handleChange(e) {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  }

  async function handleAvatar(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setMessage({ type: "error", text: "Photo must be 2 MB or smaller." });
    setAvatarBusy(true);
    try {
      const res = await uploadInstructorAvatar(file);
      setUser(res.visiter);
      localStorage.setItem("user", JSON.stringify(res.visiter));
      setMessage({ type: "success", text: "Profile photo updated." });
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.message || "Photo upload failed." });
    } finally {
      setAvatarBusy(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: "", text: "" });
    try {
      const res = await updateInstructorProfile({ ...form, socialLinks: social });
      setUser(res.visiter);
      localStorage.setItem("user", JSON.stringify(res.visiter));
      setMessage({ type: "success", text: "Profile updated." });
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.message || "Could not save your profile." });
    } finally {
      setSaving(false);
    }
  }

  if (!loading && !isInstructor) {
    return (
      <section style={{ padding: "8rem 2rem", minHeight: "100vh", background: "var(--bg)", textAlign: "center" }}>
        <h1 style={{ fontSize: "1.8rem", fontWeight: 700, marginBottom: "0.75rem" }}>Instructor dashboard</h1>
        <p style={{ color: "var(--muted)", marginBottom: "1.5rem" }}>Sign in with an approved instructor account to see this page.</p>
        <Link to="/become-instructor" style={{ color: "var(--primary)", fontWeight: 600, textDecoration: "none" }}>Apply to teach →</Link>
      </section>
    );
  }

  return (
    <div ref={pageRef}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <p style={{ fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.12em", color: "var(--primary)", fontWeight: 700, marginBottom: "0.5rem" }}>Instructor dashboard</p>
        <h1 className="rs-h1" style={{ fontSize: "clamp(1.8rem,4vw,2.6rem)", fontWeight: 800, marginBottom: "2rem" }}>
          Welcome back, {user?.firstname || "instructor"}
        </h1>

        {loadError && (
          <div role="alert" style={{ marginBottom: "1.5rem", padding: "0.8rem 1rem", borderRadius: 10, background: "var(--danger-soft)", border: "1px solid rgba(239,68,68,0.3)", color: "#B91C1C" }}>
            {loadError}
          </div>
        )}

        {/* Stats */}
        <div className="rs-grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: "1rem", marginBottom: "2rem" }}>
          {[
            { label: "Courses", value: stats.courses },
            { label: "Published", value: stats.published },
            { label: "Students", value: stats.students },
          ].map((s) => (
            <div key={s.label} className="id-card" style={{ padding: "1.25rem", borderRadius: 14, border: "1px solid var(--border)", background: "var(--surface)", boxShadow: "var(--shadow-sm)" }}>
              <div style={{ fontSize: "1.8rem", fontWeight: 800, color: "var(--primary)" }}>{s.value}</div>
              <div style={{ color: "var(--muted)", fontSize: "0.85rem", marginTop: "0.25rem" }}>{s.label}</div>
            </div>
          ))}
        </div>

        <DashboardInsights />

        <div className="rs-split" style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "1.5rem", alignItems: "start" }}>
          {/* Courses */}
          <div className="id-card" style={{ padding: "1.5rem", borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface)", boxShadow: "var(--shadow-sm)" }}>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: "1rem" }}>Your courses</h2>
            {loading ? (
              <p style={{ color: "var(--muted)" }}>Loading…</p>
            ) : courses.length === 0 ? (
              <p style={{ color: "var(--muted)", lineHeight: 1.6 }}>You have not published a course yet. Courses you create will appear here.</p>
            ) : (
              <div className="rs-scroll-x">
                {courses.map((c) => (
                  <div key={c._id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", padding: "0.85rem 0", borderTop: "1px solid var(--border)" }}>
                    <div>
                      <div style={{ fontWeight: 600, marginBottom: "0.2rem" }}>{c.title}</div>
                      <div style={{ color: "var(--muted)", fontSize: "0.82rem" }}>{c.students} students · {c.level || "All levels"}</div>
                    </div>
                    <span style={{ fontSize: "0.75rem", padding: "0.25rem 0.6rem", borderRadius: 999, border: "1px solid var(--border)", background: c.isPublished ? "var(--primary-soft)" : "var(--surface-subtle)", color: c.isPublished ? "var(--primary)" : "var(--muted)", fontWeight: 600, whiteSpace: "nowrap" }}>
                      {c.isPublished ? "Published" : "Draft"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Profile */}
          <form onSubmit={handleSave} className="id-card" style={{ padding: "1.5rem", borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface)", boxShadow: "var(--shadow-sm)", display: "grid", gap: "0.9rem" }}>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: "0.2rem" }}>Your profile</h2>
            <div style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ width: 64, height: 64, borderRadius: "50%", overflow: "hidden", background: "var(--gradient-primary)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 700, fontSize: "1.2rem", flexShrink: 0 }}>
                {user?.avatar ? <img src={fileUrl(user.avatar)} alt="Your profile" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (user?.firstname || "I").charAt(0).toUpperCase()}
              </div>
              <label style={{ ...inputStyle, width: "auto", cursor: avatarBusy ? "wait" : "pointer", fontSize: "0.82rem", padding: "0.5rem 0.9rem" }}>
                {avatarBusy ? "Uploading…" : "Change photo"}
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleAvatar} disabled={avatarBusy} style={{ display: "none" }} />
              </label>
            </div>
            <div style={{ color: "var(--muted)", fontSize: "0.82rem", marginBottom: "0.2rem" }}>{user?.usermail}</div>

            <div className="rs-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.8rem" }}>
              <div>
                <label htmlFor="id-first" style={labelStyle}>First name</label>
                <input id="id-first" name="firstname" value={form.firstname || ""} onChange={handleChange} style={inputStyle} />
              </div>
              <div>
                <label htmlFor="id-last" style={labelStyle}>Last name</label>
                <input id="id-last" name="lastname" value={form.lastname || ""} onChange={handleChange} style={inputStyle} />
              </div>
            </div>
            <div className="rs-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.8rem" }}>
              <div>
                <label htmlFor="id-phone" style={labelStyle}>Phone</label>
                <input id="id-phone" name="userphone" value={form.userphone || ""} onChange={handleChange} style={inputStyle} />
              </div>
              <div>
                <label htmlFor="id-city" style={labelStyle}>City</label>
                <input id="id-city" name="city" value={form.city || ""} onChange={handleChange} style={inputStyle} />
              </div>
            </div>
            <div>
              <label htmlFor="id-expertise" style={labelStyle}>Expertise</label>
              <textarea id="id-expertise" name="expertise" rows={3} value={form.expertise || ""} onChange={handleChange} style={{ ...inputStyle, resize: "vertical" }} />
            </div>
            <div>
              <label htmlFor="id-bio" style={labelStyle}>Bio (shown on your course pages)</label>
              <textarea id="id-bio" name="bio" rows={4} maxLength={1000} value={form.bio || ""} onChange={handleChange} style={{ ...inputStyle, resize: "vertical" }} />
            </div>
            <fieldset style={{ border: "none", padding: 0, margin: 0, display: "grid", gap: "0.6rem" }}>
              <legend style={{ ...labelStyle, marginBottom: 6 }}>Social links (optional, start with https://)</legend>
              {SOCIAL_KEYS.map((k) => (
                <div key={k}>
                  <label htmlFor={`id-social-${k}`} style={labelStyle}>{SOCIAL_LABELS[k]}</label>
                  <input id={`id-social-${k}`} type="url" maxLength={300} value={social[k] || ""} onChange={(e) => setSocial((s) => ({ ...s, [k]: e.target.value }))} placeholder="https://" style={inputStyle} />
                </div>
              ))}
            </fieldset>

            {message.text && (
              <div role="status" style={{ fontSize: "0.85rem", color: message.type === "success" ? "#a5b4fc" : "#fca5a5" }}>{message.text}</div>
            )}

            <button type="submit" disabled={saving || loading} style={{ padding: "0.75rem 1.25rem", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#4f46e5,#7c3aed)", color: "#fff", fontFamily: "inherit", fontWeight: 600, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}>
              {saving ? "Saving…" : "Save profile"}
            </button>
          </form>
        </div>

        <ResourcesPanel courses={courses} />
      </div>
    </div>
  );
}
