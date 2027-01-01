import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const STEPS = [
  { n: "01", title: "Pick a course", text: "Browse expert-led courses and choose your path." },
  { n: "02", title: "Learn at your pace", text: "Watch lectures, complete assignments and track progress." },
  { n: "03", title: "Earn your certificate", text: "Pass the exams and get a certificate to share." },
];

export default function Steps3D() {
  const wrapRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.utils.toArray(".step3d").forEach((card) => {
        gsap.fromTo(
          card,
          { rotateX: -70, opacity: 0, y: 60, transformPerspective: 900, transformOrigin: "50% 100%" },
          {
            rotateX: 0, opacity: 1, y: 0, ease: "none",
            scrollTrigger: { trigger: card, start: "top 95%", end: "top 55%", scrub: true },
          }
        );
      });
    }, wrapRef);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={wrapRef} style={{ padding: "5rem 1.5rem", background: "var(--surface)" }}>
      <h2 style={{ textAlign: "center", fontSize: "clamp(1.6rem,4vw,2.4rem)", fontWeight: 800, color: "var(--text)", marginBottom: "2.5rem" }}>
        How It Works
      </h2>
      <div style={{ maxWidth: 960, margin: "0 auto", display: "grid", gap: "1.5rem", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
        {STEPS.map((s) => (
          <div
            key={s.n}
            className="step3d"
            style={{ background: "linear-gradient(135deg,#0F766E,#14B8A6 60%,#2DD4BF)", color: "#FFFFFF", borderRadius: 18, padding: "2rem", boxShadow: "0 20px 40px rgba(15, 118, 110,0.25)" }}
          >
            <div style={{ fontSize: "2.4rem", fontWeight: 900, opacity: 0.4 }}>{s.n}</div>
            <h3 style={{ fontSize: "1.25rem", fontWeight: 700, margin: "0.5rem 0" }}>{s.title}</h3>
            <p style={{ opacity: 0.92, lineHeight: 1.6 }}>{s.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
