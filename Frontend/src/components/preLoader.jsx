import { useState, useEffect, useRef } from "react";
import gsap from "gsap";

export default function PreLoader({ onDone }) {
  const [progress, setProgress] = useState(0);
  const logoRef = useRef(null);
  const ringRef = useRef(null);
  const barRef  = useRef(null);
  const preRef  = useRef(null);

  useEffect(() => {
    // Entrance sequence
    const tl = gsap.timeline();
    tl.from(logoRef.current, { opacity: 0, y: 16, duration: 0.35, ease: "power3.out" })
      .from(ringRef.current, { opacity: 0, scale: 0.7, duration: 0.25, ease: "back.out(1.7)" }, "-=0.15")
      .from(barRef.current,  { opacity: 0, scaleX: 0, duration: 0.2, transformOrigin: "left" }, "-=0.1");

    // Progress fill
    const iv = setInterval(() => {
      setProgress((p) => {
        if (p >= 95) { clearInterval(iv); return 95; }
        return Math.min(p + 25, 95);
      });
    }, 100);

    // Exit quickly so the app stays snappy
    let fadeTimer;
    const t = setTimeout(() => {
      setProgress(100);
      fadeTimer = setTimeout(() => {
        gsap.to(preRef.current, {
          opacity: 0, y: -16, duration: 0.3, ease: "power2.in",
          onComplete: onDone,
        });
      }, 150);
    }, 550);

    return () => {
      clearInterval(iv);
      clearTimeout(t);
      if (fadeTimer) clearTimeout(fadeTimer);
      tl.kill();
    };
  }, [onDone]);

  return (
    <div ref={preRef} style={{
      position: "fixed", inset: 0, background: "var(--bg)", zIndex: 9999,
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", gap: "2rem",
    }}>
      <div ref={logoRef} style={{
        fontSize: "2.5rem", fontWeight: 900,
        background: "var(--gradient-hero)",
        WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
      }}>
        EduVerse
      </div>

      <div ref={ringRef} style={{
        width: 60, height: 60, borderRadius: "50%",
        border: "2px solid var(--border)", borderTopColor: "var(--primary)",
        animation: "spin 1s linear infinite",
      }} />

      <div ref={barRef} style={{ width: 200, height: 3, background: "var(--border)", borderRadius: 3, overflow: "hidden" }}>
        <div style={{
          height: "100%", background: "var(--gradient-hero)",
          width: `${progress}%`, transition: "width 0.3s ease",
        }} />
      </div>
    </div>
  );
}