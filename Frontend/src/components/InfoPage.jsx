import { useEffect, useRef } from "react";
import gsap from "gsap";

// Shared layout for the static information pages linked from the footer.
export default function InfoPage({ eyebrow, title, intro, children }) {
  const pageRef = useRef(null);

  useEffect(() => {
    const tween = gsap.from(pageRef.current, {
      opacity: 0,
      y: 40,
      duration: 0.8,
      ease: "power3.out",
    });
    return () => tween.kill();
  }, []);

  return (
    <section
      ref={pageRef}
      className="rs-section"
      style={{ padding: "6rem 2rem", minHeight: "100vh", background: "#12121f" }}
    >
      <div style={{ maxWidth: 1000, margin: "0 auto" }}>
        {eyebrow && (
          <p style={{ fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.12em", color: "#818cf8", fontWeight: 600, marginBottom: "0.75rem" }}>
            {eyebrow}
          </p>
        )}
        <h1 className="rs-h1" style={{ fontSize: "2.5rem", fontWeight: 700, lineHeight: 1.2, marginBottom: "1rem" }}>
          {title}
        </h1>
        {intro && (
          <p style={{ color: "#8b87a8", marginBottom: "2.5rem", lineHeight: 1.7, maxWidth: 720 }}>{intro}</p>
        )}
        {children}
      </div>
    </section>
  );
}

// A bordered card used across the information pages.
export function InfoCard({ children, style }) {
  return (
    <div
      style={{
        padding: "1.5rem",
        borderRadius: 12,
        border: "1px solid rgba(255,255,255,0.08)",
        background: "rgba(255,255,255,0.035)",
        ...style,
      }}
    >
      {children}
    </div>
  );
}
