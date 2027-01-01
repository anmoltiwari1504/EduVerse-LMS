import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import gsap from "gsap";
import { applyAsInstructor } from "../services/instructorService";
import EmailCodeVerify from "../components/EmailCodeVerify";

// One page for both "Become an Instructor" (hero) and "Start Teaching Today" (CTA).
const BENEFITS = [
  { title: "Share your expertise", desc: "Turn what you know into structured lessons, notes and assignments." },
  { title: "Reach ambitious learners", desc: "Your courses appear in the EduVerse catalogue alongside the rest of our instructors." },
  { title: "Manage from one dashboard", desc: "Update your profile and see the courses you teach and how many students they reach." },
];

const EMPTY = {
  firstname: "",
  lastname: "",
  usermail: "",
  password: "",
  confirmPassword: "",
  userphone: "",
  city: "",
  expertise: "",
};

const inputStyle = {
  width: "100%",
  padding: "0.75rem 1rem",
  borderRadius: 10,
  border: "1px solid var(--border)",
  background: "var(--bg)",
  color: "var(--text)",
  fontFamily: "inherit",
  fontSize: "0.92rem",
  outline: "none",
  boxSizing: "border-box",
};

const labelStyle = { display: "block", fontSize: "0.8rem", color: "var(--muted)", marginBottom: "0.4rem", fontWeight: 500 };

export default function BecomeInstructor() {
  const pageRef = useRef(null);
  const formRef = useRef(null);
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(null); // { pendingApproval, message }
  const [emailToken, setEmailToken] = useState(null);

  const storedUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  })();
  const alreadyInstructor = storedUser?.role === "instructor";

  // GSAP entrance animation when the page opens
  useEffect(() => {
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".bi-eyebrow", { y: 20, opacity: 0, duration: 0.5 })
        .from(".bi-title", { y: 40, opacity: 0, duration: 0.8 }, "-=0.25")
        .from(".bi-lead", { y: 24, opacity: 0, duration: 0.6 }, "-=0.5")
        .from(".bi-benefit", { y: 40, opacity: 0, duration: 0.6, stagger: 0.12 }, "-=0.35")
        .from(formRef.current, { x: 60, opacity: 0, duration: 0.8 }, "-=0.9");
    }, pageRef);
    return () => ctx.revert();
  }, []);

  // Animate the result panel in whenever the outcome changes
  useEffect(() => {
    if (!submitted) return;
    const ctx = gsap.context(() => {
      gsap.from(".bi-result", { y: 24, opacity: 0, scale: 0.98, duration: 0.6, ease: "power3.out" });
    }, pageRef);
    return () => ctx.revert();
  }, [submitted]);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  }

  function validate() {
    if (!form.firstname.trim() || !form.lastname.trim()) return "Enter your first and last name.";
    if (!/^\S+@\S+\.\S+$/.test(form.usermail.trim())) return "Enter a valid email address.";
    if (form.password.length < 8) return "Password must be at least 8 characters.";
    if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) return "Password must contain at least one letter and one number.";
    if (form.password !== form.confirmPassword) return "Passwords do not match.";
    if (!emailToken) return "Verify your email address first.";
    if (!form.expertise.trim()) return "Tell us what you teach.";
    return "";
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await applyAsInstructor({
        firstname: form.firstname.trim(),
        lastname: form.lastname.trim(),
        usermail: form.usermail.trim(),
        password: form.password,
        userphone: form.userphone,
        city: form.city,
        expertise: form.expertise,
        emailVerificationToken: emailToken,
      });

      if (res.pendingApproval) {
        setSubmitted({ pendingApproval: true, message: res.message });
      } else {
        // auto-approved: sign in straight away and go to the instructor dashboard
        localStorage.setItem("token", res.accessToken);
        localStorage.setItem("user", JSON.stringify(res.visiter));
        navigate("/instructor");
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Could not submit your application.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section ref={pageRef} className="rs-section" style={{ padding: "7rem 2rem 6rem", minHeight: "100vh", background: "var(--bg)", overflow: "hidden" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4rem", alignItems: "start" }} className="rs-grid-2 bi-grid">
        {/* Left: pitch */}
        <div>
          <p className="bi-eyebrow" style={{ fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.12em", color: "var(--primary)", fontWeight: 700, marginBottom: "0.75rem" }}>
            Start Teaching Today
          </p>
          <h1 className="bi-title rs-h1" style={{ fontSize: "clamp(2.2rem,5vw,3.4rem)", fontWeight: 800, lineHeight: 1.12, marginBottom: "1.25rem", color: "var(--text)" }}>
            Become an{" "}
            <span style={{ color: "var(--primary)" }}>
              Instructor
            </span>
          </h1>
          <p className="bi-lead" style={{ color: "var(--muted)", fontSize: "1.02rem", lineHeight: 1.75, marginBottom: "2.25rem", maxWidth: 520 }}>
            Share what you know with learners across the world. Apply below and our team will review your application before your account goes live.
          </p>

          <div style={{ display: "grid", gap: "1rem" }}>
            {BENEFITS.map((b) => (
              <div key={b.title} className="bi-benefit" style={{ padding: "1.25rem 1.4rem", borderRadius: 14, border: "1px solid var(--border)", background: "var(--surface)", boxShadow: "var(--shadow-sm)" }}>
                <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "0.35rem", color: "var(--text)" }}>{b.title}</h3>
                <p style={{ color: "var(--muted)", fontSize: "0.9rem", lineHeight: 1.6, margin: 0 }}>{b.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right: application */}
        <div ref={formRef} style={{ padding: "2rem", borderRadius: 20, border: "1px solid var(--border)", background: "var(--surface)", boxShadow: "var(--shadow-md)" }}>
          {alreadyInstructor && (
            <div style={{ marginBottom: "1.25rem", padding: "0.85rem 1rem", borderRadius: 10, background: "var(--primary-soft)", border: "1px solid rgba(15, 118, 110,0.28)", color: "var(--primary)", fontSize: "0.88rem" }}>
              You already teach on EduVerse. <Link to="/instructor" style={{ color: "var(--primary-hover)", fontWeight: 600 }}>Go to your dashboard →</Link>
            </div>
          )}

          {submitted ? (
            <div className="bi-result" style={{ textAlign: "center", padding: "1.5rem 0" }}>
              <div style={{ width: 56, height: 56, borderRadius: "50%", margin: "0 auto 1.25rem", background: "var(--primary)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.5rem" }}>✓</div>
              <h2 style={{ fontSize: "1.4rem", fontWeight: 700, marginBottom: "0.75rem", color: "var(--text)" }}>Application received</h2>
              <p style={{ color: "var(--muted)", lineHeight: 1.7, marginBottom: "1.5rem" }}>{submitted.message}</p>
              <Link to="/" style={{ color: "var(--primary)", fontWeight: 600, textDecoration: "none" }}>Back to home →</Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate style={{ display: "grid", gap: "1.1rem" }}>
              <h2 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "0.2rem", color: "var(--text)" }}>Instructor application</h2>
              <p style={{ color: "var(--muted)", fontSize: "0.85rem", marginTop: 0, marginBottom: "0.4rem" }}>It takes about two minutes.</p>

              <div className="rs-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.9rem" }}>
                <div>
                  <label htmlFor="bi-first" style={labelStyle}>First name</label>
                  <input id="bi-first" name="firstname" value={form.firstname} onChange={handleChange} style={inputStyle} autoComplete="given-name" />
                </div>
                <div>
                  <label htmlFor="bi-last" style={labelStyle}>Last name</label>
                  <input id="bi-last" name="lastname" value={form.lastname} onChange={handleChange} style={inputStyle} autoComplete="family-name" />
                </div>
              </div>

              <div>
                <label htmlFor="bi-email" style={labelStyle}>Email</label>
                <input id="bi-email" type="email" name="usermail" value={form.usermail} onChange={handleChange} style={inputStyle} autoComplete="email" />
              </div>

              <EmailCodeVerify email={form.usermail} onVerified={setEmailToken} />

              <div>
                <label htmlFor="bi-password" style={labelStyle}>Password (min. 5 characters)</label>
                <input id="bi-password" type="password" name="password" value={form.password} onChange={handleChange} style={inputStyle} autoComplete="new-password" />
              </div>

              <div>
                <label htmlFor="bi-confirm" style={labelStyle}>Confirm password</label>
                <input id="bi-confirm" type="password" name="confirmPassword" value={form.confirmPassword} onChange={handleChange} style={inputStyle} autoComplete="new-password" />
                {form.confirmPassword.length > 0 && form.confirmPassword !== form.password && (
                  <div style={{ fontSize: "0.78rem", color: "#fca5a5", marginTop: 6 }}>Passwords do not match</div>
                )}
              </div>

              <div className="rs-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.9rem" }}>
                <div>
                  <label htmlFor="bi-phone" style={labelStyle}>Phone (optional)</label>
                  <input id="bi-phone" name="userphone" value={form.userphone} onChange={handleChange} style={inputStyle} autoComplete="tel" />
                </div>
                <div>
                  <label htmlFor="bi-city" style={labelStyle}>City (optional)</label>
                  <input id="bi-city" name="city" value={form.city} onChange={handleChange} style={inputStyle} autoComplete="address-level2" />
                </div>
              </div>

              <div>
                <label htmlFor="bi-expertise" style={labelStyle}>What will you teach?</label>
                <textarea id="bi-expertise" name="expertise" rows={4} value={form.expertise} onChange={handleChange} placeholder="e.g. React, Node.js and system design for working developers" style={{ ...inputStyle, resize: "vertical" }} />
              </div>

              {error && (
                <div role="alert" style={{ padding: "0.7rem 0.9rem", borderRadius: 10, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#fca5a5", fontSize: "0.85rem" }}>
                  {error}
                </div>
              )}

              <button type="submit" disabled={submitting} style={{ padding: "0.85rem 1.5rem", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#0F766E,#14B8A6)", color: "#fff", fontFamily: "inherit", fontSize: "0.95rem", fontWeight: 600, cursor: submitting ? "not-allowed" : "pointer", opacity: submitting ? 0.7 : 1 }}>
                {submitting ? "Submitting…" : "Submit application →"}
              </button>

              <p style={{ color: "#8b87a8", fontSize: "0.8rem", margin: 0, textAlign: "center" }}>
                Already approved? Use Login in the top bar to sign in.
              </p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
