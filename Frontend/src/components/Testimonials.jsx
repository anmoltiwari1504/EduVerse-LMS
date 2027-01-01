import { useState, useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MOCK_TESTI } from "../data";

gsap.registerPlugin(ScrollTrigger);

export default function Testimonials() {
  const [activeIdx, setActiveIdx] = useState(1);
  const headingRef = useRef(null);
  const gridRef    = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(headingRef.current, {
        y: 30, opacity: 0, duration: 0.7, ease: "power3.out",
        scrollTrigger: { trigger: headingRef.current, start: "top 85%" },
      });
      gsap.from(".testi-card-item", {
        y: 40, opacity: 0, duration: 0.6, stagger: 0.12, ease: "power3.out",
        scrollTrigger: { trigger: gridRef.current, start: "top 85%" },
      });
    });
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    const iv = setInterval(() => setActiveIdx((i) => (i + 1) % MOCK_TESTI.length), 3500);
    return () => clearInterval(iv);
  }, []);

  return (
    <section className="rs-section" style={{ padding: "6rem 2rem", background: "var(--bg)" }}>
      <div style={{ maxWidth: 1200, margin: "0 auto" }}>
        <div ref={headingRef} style={{ textAlign: "center", maxWidth: 560, margin: "0 auto 3rem" }}>
          <p style={{ fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.12em", color: "var(--primary)", fontWeight: 700, marginBottom: "0.75rem" }}>Testimonials</p>
          <h2 style={{ fontSize: "clamp(1.8rem,4vw,3rem)", fontWeight: 800, lineHeight: 1.2, color: "var(--text)" }}>
            What our learners{" "}
            <span style={{ color: "var(--primary)" }}>say</span>
          </h2>
        </div>

        <div ref={gridRef} className="testi-grid rs-grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "1.5rem" }}>
          {MOCK_TESTI.map((t, i) => (
            <div key={t.name} className="testi-card-item" style={{
              background: "var(--surface)",
              border: `1px solid ${i === activeIdx ? "rgba(15, 118, 110,0.35)" : "var(--border)"}`,
              borderRadius: 16, padding: "1.75rem",
              boxShadow: i === activeIdx ? "var(--shadow-md)" : "var(--shadow-sm)",
              transform: i === activeIdx ? "translateY(-4px)" : "translateY(0)",
              transition: "border-color 0.35s, transform 0.35s, box-shadow 0.35s",
            }}>
              <div style={{ fontSize: "2.5rem", lineHeight: 1, color: "rgba(15, 118, 110,0.2)", fontFamily: "serif", marginBottom: "0.5rem" }}>"</div>
              <p style={{ fontSize: "0.9rem", color: "var(--muted)", lineHeight: 1.7, marginBottom: "1.25rem" }}>{t.text}</p>
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                <div style={{ width: 40, height: 40, borderRadius: "50%", background: `linear-gradient(135deg,${t.color},${t.color}cc)`, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.9rem", color: "#fff", flexShrink: 0 }}>{t.initials}</div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: "0.9rem", color: "var(--text)" }}>{t.name}</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>{t.role}</div>
                  <div style={{ color: "var(--warning)", fontSize: "0.75rem", marginTop: 3 }}>{"★".repeat(t.rating)}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
