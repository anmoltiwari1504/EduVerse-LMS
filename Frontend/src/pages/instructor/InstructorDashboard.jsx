import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { getInstructorMe, getInstructorCourses, updateInstructorProfile } from "../../services/instructorService";

const PROFILE_KEYS = ["firstname", "lastname", "userphone", "city", "expertise"];

const inputStyle = {
  width: "100%",
  padding: "0.7rem 0.9rem",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.1)",
  background: "rgba(255,255,255,0.04)",
  color: "#f1f0ff",
  fontFamily: "inherit",
  fontSize: "0.9rem",
  outline: "none",
  boxSizing: "border-box",
};
const labelStyle = { display: "block", fontSize: "0.78rem", color: "#8b87a8", marginBottom: "0.35rem", fontWeight: 500 };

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

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: "", text: "" });
    try {
      const res = await updateInstructorProfile(form);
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
      <section style={{ padding: "8rem 2rem", minHeight: "100vh", background: "#0a0a12", textAlign: "center" }}>
        <h1 style={{ fontSize: "1.8rem", fontWeight: 700, marginBottom: "0.75rem" }}>Instructor dashboard</h1>
        <p style={{ color: "#8b87a8", marginBottom: "1.5rem" }}>Sign in with an approved instructor account to see this page.</p>
        <Link to="/become-instructor" style={{ color: "#818cf8", fontWeight: 600, textDecoration: "none" }}>Apply to teach →</Link>
      </section>
    );
  }

  return (
    <section ref={pageRef} className="rs-section" style={{ padding: "7rem 2rem 6rem", minHeight: "100vh", background: "#0a0a12" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <p style={{ fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.12em", color: "#818cf8", fontWeight: 600, marginBottom: "0.5rem" }}>Instructor dashboard</p>
        <h1 className="rs-h1" style={{ fontSize: "clamp(1.8rem,4vw,2.6rem)", fontWeight: 700, marginBottom: "2rem" }}>
          Welcome back, {user?.firstname || "instructor"}
        </h1>

        {loadError && (
          <div role="alert" style={{ marginBottom: "1.5rem", padding: "0.8rem 1rem", borderRadius: 10, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#fca5a5" }}>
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
            <div key={s.label} className="id-card" style={{ padding: "1.25rem", borderRadius: 14, border: "1px solid rgba(255,255,255,0.08)", background: "#12121f" }}>
              <div style={{ fontSize: "1.8rem", fontWeight: 700, background: "linear-gradient(135deg,#818cf8,#c084fc)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>{s.value}</div>
              <div style={{ color: "#8b87a8", fontSize: "0.85rem", marginTop: "0.25rem" }}>{s.label}</div>
            </div>
          ))}
        </div>

        <div className="rs-split" style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "1.5rem", alignItems: "start" }}>
          {/* Courses */}
          <div className="id-card" style={{ padding: "1.5rem", borderRadius: 16, border: "1px solid rgba(255,255,255,0.08)", background: "#12121f" }}>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 600, marginBottom: "1rem" }}>Your courses</h2>
            {loading ? (
              <p style={{ color: "#8b87a8" }}>Loading…</p>
            ) : courses.length === 0 ? (
              <p style={{ color: "#8b87a8", lineHeight: 1.6 }}>You have not published a course yet. Courses you create will appear here.</p>
            ) : (
              <div className="rs-scroll-x">
                {courses.map((c) => (
                  <div key={c._id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", padding: "0.85rem 0", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                    <div>
                      <div style={{ fontWeight: 600, marginBottom: "0.2rem" }}>{c.title}</div>
                      <div style={{ color: "#8b87a8", fontSize: "0.82rem" }}>{c.students} students · {c.level || "All levels"}</div>
                    </div>
                    <span style={{ fontSize: "0.75rem", padding: "0.25rem 0.6rem", borderRadius: 999, border: "1px solid rgba(255,255,255,0.1)", color: c.isPublished ? "#a5b4fc" : "#8b87a8", whiteSpace: "nowrap" }}>
                      {c.isPublished ? "Published" : "Draft"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Profile */}
          <form onSubmit={handleSave} className="id-card" style={{ padding: "1.5rem", borderRadius: 16, border: "1px solid rgba(255,255,255,0.08)", background: "#12121f", display: "grid", gap: "0.9rem" }}>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 600, marginBottom: "0.2rem" }}>Your profile</h2>
            <div style={{ color: "#8b87a8", fontSize: "0.82rem", marginBottom: "0.2rem" }}>{user?.usermail}</div>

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

            {message.text && (
              <div role="status" style={{ fontSize: "0.85rem", color: message.type === "success" ? "#a5b4fc" : "#fca5a5" }}>{message.text}</div>
            )}

            <button type="submit" disabled={saving || loading} style={{ padding: "0.75rem 1.25rem", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#4f46e5,#7c3aed)", color: "#fff", fontFamily: "inherit", fontWeight: 600, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}>
              {saving ? "Saving…" : "Save profile"}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
