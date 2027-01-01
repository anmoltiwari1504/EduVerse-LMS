import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { toast } from "react-toastify";
import { submitContactMessage } from "../services/contactService";
import { useGsapButton } from "../hooks/useGsapButton";

gsap.registerPlugin(ScrollTrigger);

const INITIAL = {
  fullName: "",
  email: "",
  phone: "",
  subject: "",
  message: "",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_CHARS_RE = /^\+?[\d\s().-]+$/;

function validate(data) {
  const errors = {};
  if (data.fullName.trim().length < 2) errors.fullName = "Please enter your full name (at least 2 characters).";
  if (!EMAIL_RE.test(data.email.trim())) errors.email = "Please enter a valid email address.";

  const phone = data.phone.trim();
  const digits = phone.replace(/\D/g, "");
  if (!phone) {
    errors.phone = "Phone number is required.";
  } else if (!PHONE_CHARS_RE.test(phone) || digits.length < 7 || digits.length > 15) {
    errors.phone = "Enter a valid phone number (7–15 digits, optional + country code).";
  }

  if (data.subject.trim().length < 3) errors.subject = "Please enter a subject (at least 3 characters).";
  if (data.message.trim().length < 10) errors.message = "Please enter a message (at least 10 characters).";
  return errors;
}

export default function Contact() {
  const pageRef = useRef(null);
  const submitBtnRef = useGsapButton({ scale: 1.02, y: -2 });

  const [formData, setFormData] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState(null); // { type: "success"|"error", text }

  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !pageRef.current) return undefined;

    const ctx = gsap.context(() => {
      gsap.from(".contact-reveal", {
        opacity: 0,
        y: 28,
        duration: 0.6,
        stagger: 0.1,
        ease: "power3.out",
        clearProps: "transform",
        scrollTrigger: { trigger: pageRef.current, start: "top 85%", once: true },
      });
    }, pageRef);

    return () => ctx.revert();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
    if (status) setStatus(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = validate(formData);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.error("Please fix the highlighted fields.");
      return;
    }

    setSubmitting(true);
    setStatus(null);
    try {
      const res = await submitContactMessage({
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        subject: formData.subject.trim(),
        message: formData.message.trim(),
      });
      const text = res?.message || "Message sent successfully! We will reply soon.";
      setStatus({ type: "success", text });
      toast.success(text);
      setFormData(INITIAL);
      setErrors({});
    } catch (err) {
      const text =
        err?.response?.data?.message ||
        "Could not send your message right now. Please try again.";
      setStatus({ type: "error", text });
      toast.error(text);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      ref={pageRef}
      className="rs-section"
      style={{
        padding: "7rem 1.5rem 5rem",
        minHeight: "100vh",
        background: "var(--gradient-hero-light)",
        color: "var(--text)",
      }}
    >
      <div style={{ maxWidth: 1080, margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "2rem", alignItems: "start" }}>
        {/* Left info panel */}
        <div className="contact-reveal" style={{ paddingTop: "0.5rem" }}>
          <span
            style={{
              display: "inline-block",
              padding: "0.35rem 0.9rem",
              borderRadius: 999,
              background: "var(--primary-soft)",
              color: "var(--primary)",
              fontSize: "0.78rem",
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              marginBottom: "1rem",
            }}
          >
            Get in touch
          </span>
          <h1
            className="rs-h1"
            style={{
              fontSize: "clamp(2.1rem, 4.5vw, 3rem)",
              fontWeight: 900,
              lineHeight: 1.1,
              letterSpacing: "-0.025em",
              marginBottom: "1rem",
              color: "var(--text)",
            }}
          >
            Let’s talk about your{" "}
            <span style={{ color: "var(--primary)" }}>learning goals</span>
          </h1>
          <p style={{ color: "var(--muted)", fontSize: "1rem", lineHeight: 1.7, maxWidth: 440, marginBottom: "2rem" }}>
            Have a question about courses, enrollments, payments, or becoming an instructor? Send us a message and our team will respond promptly.
          </p>

          <div style={{ display: "grid", gap: "0.9rem" }}>
            {[
              { icon: "⚡", title: "Fast Response", desc: "Most inquiries receive a reply within 24 hours." },
              { icon: "🎓", title: "Student & Course Help", desc: "Guidance on courses, certificates, and SmartBook." },
              { icon: "🤝", title: "Partnerships", desc: "Reach out for institutional or team training plans." },
            ].map((item) => (
              <div
                key={item.title}
                className="saas-card"
                style={{ display: "flex", gap: "0.9rem", padding: "1rem 1.15rem", alignItems: "flex-start" }}
              >
                <span
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 11,
                    background: "var(--primary-soft)",
                    display: "grid",
                    placeItems: "center",
                    fontSize: "1.15rem",
                    flexShrink: 0,
                  }}
                >
                  {item.icon}
                </span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: "0.94rem", color: "var(--text)" }}>{item.title}</div>
                  <div style={{ fontSize: "0.84rem", color: "var(--muted)", marginTop: 2 }}>{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right form card */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="contact-reveal saas-card"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "1rem",
            padding: "2rem",
            borderRadius: 20,
            boxShadow: "var(--shadow-lg)",
          }}
        >
          <h2 style={{ fontSize: "1.35rem", fontWeight: 800, color: "var(--text)", marginBottom: "0.15rem" }}>
            Send us a message
          </h2>
          <p style={{ color: "var(--muted)", fontSize: "0.86rem", marginBottom: "0.35rem" }}>
            All fields marked with <span style={{ color: "var(--danger)" }}>*</span> are required.
          </p>

          {status && (
            <div
              role={status.type === "error" ? "alert" : "status"}
              style={{
                padding: "0.75rem 1rem",
                borderRadius: 12,
                fontSize: "0.88rem",
                fontWeight: 600,
                background: status.type === "success" ? "var(--success-soft)" : "var(--danger-soft)",
                color: status.type === "success" ? "#15803D" : "#BE123C",
                border: `1px solid ${status.type === "success" ? "rgba(34,197,94,0.35)" : "rgba(225,29,72,0.35)"}`,
              }}
            >
              {status.text}
            </div>
          )}

          <label style={labelStyle}>
            <span>Full Name <span style={{ color: "var(--danger)" }}>*</span></span>
            <input
              type="text"
              name="fullName"
              placeholder="e.g. Aarav Sharma"
              value={formData.fullName}
              onChange={handleChange}
              maxLength={120}
              aria-invalid={!!errors.fullName}
              style={{ ...inputStyle, borderColor: errors.fullName ? "var(--danger)" : "var(--border)" }}
            />
            {errors.fullName && <span style={errorStyle}>{errors.fullName}</span>}
          </label>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "1rem" }}>
            <label style={labelStyle}>
              <span>Email Address <span style={{ color: "var(--danger)" }}>*</span></span>
              <input
                type="email"
                name="email"
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange}
                maxLength={160}
                aria-invalid={!!errors.email}
                style={{ ...inputStyle, borderColor: errors.email ? "var(--danger)" : "var(--border)" }}
              />
              {errors.email && <span style={errorStyle}>{errors.email}</span>}
            </label>

            <label style={labelStyle}>
              <span>Phone Number <span style={{ color: "var(--danger)" }}>*</span></span>
              <input
                type="tel"
                name="phone"
                placeholder="+91 98765 43210"
                value={formData.phone}
                onChange={handleChange}
                maxLength={30}
                required
                aria-required="true"
                aria-invalid={!!errors.phone}
                style={{ ...inputStyle, borderColor: errors.phone ? "var(--danger)" : "var(--border)" }}
              />
              {errors.phone && <span style={errorStyle}>{errors.phone}</span>}
            </label>
          </div>

          <label style={labelStyle}>
            <span>Subject <span style={{ color: "var(--danger)" }}>*</span></span>
            <input
              type="text"
              name="subject"
              placeholder="How can we help you?"
              value={formData.subject}
              onChange={handleChange}
              maxLength={160}
              aria-invalid={!!errors.subject}
              style={{ ...inputStyle, borderColor: errors.subject ? "var(--danger)" : "var(--border)" }}
            />
            {errors.subject && <span style={errorStyle}>{errors.subject}</span>}
          </label>

          <label style={labelStyle}>
            <span>Message <span style={{ color: "var(--danger)" }}>*</span></span>
            <textarea
              name="message"
              placeholder="Write your message here (at least 10 characters)…"
              rows={4}
              value={formData.message}
              onChange={handleChange}
              maxLength={3000}
              aria-invalid={!!errors.message}
              style={{
                ...inputStyle,
                resize: "vertical",
                minHeight: 112,
                borderColor: errors.message ? "var(--danger)" : "var(--border)",
              }}
            />
            {errors.message && <span style={errorStyle}>{errors.message}</span>}
          </label>

          <button
            ref={submitBtnRef}
            type="submit"
            disabled={submitting}
            className="ev-cta-btn"
            style={{
              padding: "0.92rem 1.5rem",
              borderRadius: 12,
              fontSize: "0.96rem",
              fontWeight: 700,
              fontFamily: "inherit",
              marginTop: "0.25rem",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.45rem",
              opacity: submitting ? 0.72 : 1,
              cursor: submitting ? "not-allowed" : "pointer",
            }}
          >
            <span className="ev-btn-sheen" aria-hidden="true" />
            <span style={{ position: "relative", zIndex: 1 }}>
              {submitting ? "Sending…" : "Send Message"}
            </span>
            {!submitting && (
              <span className="ev-btn-icon" aria-hidden="true" style={{ position: "relative", zIndex: 1 }}>→</span>
            )}
          </button>
        </form>
      </div>
    </section>
  );
}

const labelStyle = {
  display: "flex",
  flexDirection: "column",
  gap: "0.35rem",
  fontSize: "0.86rem",
  fontWeight: 600,
  color: "var(--text)",
};

const inputStyle = {
  padding: "0.75rem 0.9rem",
  borderRadius: 10,
  border: "1px solid var(--border)",
  background: "var(--bg)",
  color: "var(--text)",
  fontSize: "0.94rem",
  fontFamily: "inherit",
  outline: "none",
  transition: "border-color 0.2s, box-shadow 0.2s, background-color 0.2s",
};

const errorStyle = {
  fontSize: "0.78rem",
  color: "var(--danger)",
  fontWeight: 500,
};
