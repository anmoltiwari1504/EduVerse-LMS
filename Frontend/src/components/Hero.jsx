import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useNavigate } from "react-router-dom";
import ThreeBackground from "./ThreeBackground";

export default function Hero() {
  const badgeRef = useRef(null);
  const titleRef = useRef(null);
  const subRef   = useRef(null);
  const btnsRef  = useRef(null);
  const statsRef = useRef(null);
  const navigate = useNavigate();

  const orbs = [
    { w: 400, h: 400, bg: "rgba(79,70,229,0.12)",   top: "-10%",  left: "-5%",   delay: "0s" },
    { w: 300, h: 300, bg: "rgba(124,58,237,0.1)",   bottom: "10%", right: "5%",  delay: "3s" },
    { w: 200, h: 200, bg: "rgba(192,132,252,0.08)", top: "40%",   left: "60%",   delay: "5s" },
  ];

  const stats = [
    ["50K+", "Active Students"],
    ["200+", "Expert Courses"],
    ["95%",  "Completion Rate"],
    ["4.9★", "Average Rating"],
  ];

  useEffect(() => {
    const els = [badgeRef, titleRef, subRef, btnsRef, statsRef].map(r => r.current);
    gsap.set(els, { opacity: 1, y: 0 });

    const tl = gsap.timeline({ delay: 0.1 });
    tl.from(badgeRef.current, { y: 20, opacity: 0, duration: 0.6, ease: "power3.out" })
      .from(titleRef.current, { y: 40, opacity: 0, duration: 0.7, ease: "power3.out" }, "-=0.3")
      .from(subRef.current,   { y: 25, opacity: 0, duration: 0.6, ease: "power3.out" }, "-=0.4")
      .from(btnsRef.current,  { y: 20, opacity: 0, duration: 0.6, ease: "power3.out" }, "-=0.3")
      .from(statsRef.current, { opacity: 0,         duration: 0.6, ease: "power2.out" }, "-=0.2");

    return () => tl.kill();
  }, []);

  return (
    <section style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", padding: "7rem 1.5rem 4.5rem", background: "var(--gradient-hero)", color: "#FFFFFF" }}>
      <ThreeBackground />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 70% 50% at 50% 0%,rgba(255,255,255,0.12) 0%,transparent 65%)" }} />

      {orbs.map((orb, i) => (
        <div key={i} style={{ position: "absolute", borderRadius: "50%", filter: "blur(80px)", willChange: "transform", transform: "translateZ(0)", pointerEvents: "none", animation: "float 8s ease-in-out infinite", animationDelay: orb.delay, width: orb.w, height: orb.h, background: "rgba(255,255,255,0.14)", top: orb.top, left: orb.left, bottom: orb.bottom, right: orb.right }} />
      ))}

      <div style={{ position: "relative", textAlign: "center", maxWidth: 880, width: "100%", zIndex: 2 }}>
        <div ref={badgeRef} className="glass-hero-card" style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", padding: "0.45rem 1.1rem", borderRadius: 50, color: "#FFFFFF", fontSize: "0.82rem", fontWeight: 600, marginBottom: "1.5rem" }}>
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#FFFFFF", animation: "pulse 2s infinite", display: "inline-block" }} />
          10,000+ learners enrolled this month
        </div>

        <h1 ref={titleRef} style={{ fontSize: "clamp(2.2rem,6.5vw,4.8rem)", fontWeight: 900, lineHeight: 1.08, marginBottom: "1.5rem", color: "#FFFFFF", letterSpacing: "-0.025em" }}>
          Upgrade Your Skills with<br />
          <span style={{ color: "#E0E7FF", textDecoration: "underline", textDecorationColor: "rgba(255,255,255,0.4)", textUnderlineOffset: "8px" }}>
            Industry-Level
          </span>{" "}Courses
        </h1>

        <p ref={subRef} style={{ fontSize: "clamp(0.98rem,2.5vw,1.12rem)", color: "rgba(255,255,255,0.9)", maxWidth: 580, margin: "0 auto 2.5rem", lineHeight: 1.7 }}>
          Expert-led courses designed to take you from beginner to pro. Learn at your pace, build real projects, and land your dream role.
        </p>

        <div ref={btnsRef} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "1rem", flexWrap: "wrap" }}>
          <button onClick={() => {
    const section = document.getElementById("courses");
    section?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }} style={{ padding: "0.85rem 2rem", borderRadius: 12, fontFamily: "inherit", fontSize: "0.95rem", fontWeight: 700, cursor: "pointer", background: "#FFFFFF", border: "none", color: "var(--primary)", boxShadow: "0 10px 25px rgba(15,23,42,0.18)" }}>
            Explore Courses →
          </button>
          <button onClick={() => navigate("/become-instructor")} className="glass-hero-card" style={{ padding: "0.85rem 2rem", borderRadius: 12, fontFamily: "inherit", fontSize: "0.95rem", fontWeight: 600, cursor: "pointer", color: "#FFFFFF" }}>
            Become an Instructor
          </button>
        </div>

        <div ref={statsRef} className="hero-stats" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "1rem", marginTop: "3.2rem" }}>
          {stats.map(([num, label]) => (
            <div key={label} className="glass-hero-card" style={{ textAlign: "center", borderRadius: 16, padding: "1.1rem 1rem" }}>
              <div style={{ fontSize: "clamp(1.5rem,3vw,2rem)", fontWeight: 800, color: "#FFFFFF" }}>{num}</div>
              <div style={{ fontSize: "0.82rem", color: "rgba(255,255,255,0.85)", marginTop: 2, fontWeight: 500 }}>{label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
