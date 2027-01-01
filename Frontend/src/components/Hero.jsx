import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useNavigate } from "react-router-dom";
import { useGsapButton } from "../hooks/useGsapButton";

const STATS = [
  ["50K+", "Active Students"],
  ["200+", "Expert Courses"],
  ["95%", "Completion Rate"],
  ["4.9★", "Average Rating"],
];

const FLOATING_CARDS = [
  { icon: "📘", title: "SmartBook Notes", sub: "Synced paper pages", top: "14%", left: "3%", rotate: "-5deg", delay: 0 },
  { icon: "🤖", title: "AI Study Tutor", sub: "24/7 concept help", top: "24%", right: "3%", rotate: "4deg", delay: 0.6 },
  { icon: "🏅", title: "Verified Certificates", sub: "Career-ready proof", bottom: "18%", left: "6%", rotate: "3deg", delay: 1.1 },
];

export default function Hero() {
  const heroRef = useRef(null);
  const badgeRef = useRef(null);
  const titleRef = useRef(null);
  const subRef = useRef(null);
  const btnsRef = useRef(null);
  const statsRef = useRef(null);
  const exploreBtnRef = useGsapButton({ scale: 1.04, y: -3 });
  const instructorBtnRef = useGsapButton({ scale: 1.03, y: -2 });
  const navigate = useNavigate();

  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !heroRef.current) return undefined;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ delay: 0.08 });
      tl.from(badgeRef.current, { y: 18, opacity: 0, duration: 0.55, ease: "power3.out" })
        .from(titleRef.current, { y: 36, opacity: 0, duration: 0.72, ease: "power3.out" }, "-=0.3")
        .from(subRef.current, { y: 22, opacity: 0, duration: 0.58, ease: "power3.out" }, "-=0.4")
        .from(btnsRef.current, { y: 20, opacity: 0, duration: 0.55, ease: "power3.out" }, "-=0.34")
        .from(statsRef.current?.children || [], {
          y: 22,
          opacity: 0,
          duration: 0.5,
          stagger: 0.08,
          ease: "power2.out",
        }, "-=0.28");

      gsap.to(".ev-hero-float", {
        y: -14,
        rotation: "+=1.5",
        duration: 3.6,
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true,
        stagger: 0.45,
      });

      gsap.to(".ev-hero-orb", {
        x: 18,
        y: -16,
        duration: 7,
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true,
        stagger: 0.9,
      });
    }, heroRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={heroRef}
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
        overflow: "hidden",
        padding: "7.5rem 1.5rem 4.8rem",
        background: "var(--gradient-hero-light)",
        color: "var(--text)",
      }}
    >
      {/* Soft decorative light grid */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "linear-gradient(rgba(15, 118, 110, 0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(15, 118, 110, 0.045) 1px, transparent 1px)",
          backgroundSize: "52px 52px",
          maskImage: "radial-gradient(ellipse 72% 68% at 50% 45%, #000 35%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(ellipse 72% 68% at 50% 45%, #000 35%, transparent 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Soft aqua / teal / coral ambient orbs */}
      <div
        className="ev-hero-orb"
        aria-hidden="true"
        style={{
          position: "absolute",
          width: 440,
          height: 440,
          borderRadius: "50%",
          top: "-10%",
          left: "-6%",
          background: "radial-gradient(circle, rgba(45, 212, 191, 0.30) 0%, transparent 70%)",
          filter: "blur(55px)",
          pointerEvents: "none",
        }}
      />
      <div
        className="ev-hero-orb"
        aria-hidden="true"
        style={{
          position: "absolute",
          width: 380,
          height: 380,
          borderRadius: "50%",
          bottom: "-6%",
          right: "-4%",
          background: "radial-gradient(circle, rgba(15, 118, 110, 0.20) 0%, transparent 70%)",
          filter: "blur(60px)",
          pointerEvents: "none",
        }}
      />
      <div
        className="ev-hero-orb"
        aria-hidden="true"
        style={{
          position: "absolute",
          width: 260,
          height: 260,
          borderRadius: "50%",
          top: "18%",
          right: "16%",
          background: "radial-gradient(circle, rgba(249, 115, 96, 0.20) 0%, transparent 70%)",
          filter: "blur(50px)",
          pointerEvents: "none",
        }}
      />

      {/* Subtle 3D floating educational UI chips (hidden on narrow mobile) */}
      <div className="ev-hero-floats-layer" aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none", perspective: "1000px" }}>
        <style>{`
          @media (max-width: 1120px) { .ev-hero-floats-layer { display: none; } }
        `}</style>
        {FLOATING_CARDS.map((card) => (
          <div
            key={card.title}
            className="ev-hero-float glass-hero-card"
            style={{
              position: "absolute",
              top: card.top,
              left: card.left,
              right: card.right,
              bottom: card.bottom,
              display: "flex",
              alignItems: "center",
              gap: "0.7rem",
              padding: "0.75rem 1rem",
              borderRadius: 16,
              transform: `rotate(${card.rotate}) translateZ(24px)`,
              boxShadow: "0 18px 36px rgba(11, 31, 42, 0.08)",
            }}
          >
            <span
              style={{
                width: 38,
                height: 38,
                borderRadius: 11,
                background: "var(--primary-soft)",
                display: "grid",
                placeItems: "center",
                fontSize: "1.15rem",
              }}
            >
              {card.icon}
            </span>
            <div style={{ textAlign: "left", lineHeight: 1.25 }}>
              <div style={{ fontSize: "0.84rem", fontWeight: 700, color: "var(--text)" }}>{card.title}</div>
              <div style={{ fontSize: "0.74rem", color: "var(--muted)" }}>{card.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Main Content */}
      <div style={{ position: "relative", textAlign: "center", maxWidth: 880, width: "100%", zIndex: 2, perspective: "1000px" }}>
        <div
          ref={badgeRef}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.55rem",
            padding: "0.45rem 1.15rem",
            borderRadius: 999,
            background: "rgba(255, 255, 255, 0.85)",
            border: "1px solid rgba(15, 118, 110, 0.18)",
            boxShadow: "0 6px 18px rgba(15, 118, 110, 0.09)",
            color: "var(--primary)",
            fontSize: "0.82rem",
            fontWeight: 700,
            marginBottom: "1.6rem",
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: "var(--accent)",
              boxShadow: "0 0 0 4px rgba(249, 115, 96, 0.22)",
              display: "inline-block",
            }}
          />
          10,000+ learners enrolled this month
        </div>

        <h1
          ref={titleRef}
          style={{
            fontSize: "clamp(2.35rem, 6.2vw, 4.7rem)",
            fontWeight: 900,
            lineHeight: 1.07,
            marginBottom: "1.4rem",
            color: "var(--text)",
            letterSpacing: "-0.03em",
            textShadow: "0 1px 0 rgba(255, 255, 255, 0.85), 0 14px 34px rgba(15, 118, 110, 0.10)",
          }}
        >
          Upgrade Your Skills with
          <br />
          <span
            style={{
              background: "linear-gradient(125deg, #0F766E 0%, #14B8A6 55%, #0D9488 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              filter: "drop-shadow(0 8px 20px rgba(45, 212, 191, 0.28))",
            }}
          >
            Industry-Level
          </span>{" "}
          Courses
        </h1>

        <p
          ref={subRef}
          style={{
            fontSize: "clamp(1rem, 2.3vw, 1.14rem)",
            color: "var(--muted)",
            maxWidth: 600,
            margin: "0 auto 2.4rem",
            lineHeight: 1.7,
            fontWeight: 500,
          }}
        >
          Expert-led courses, a synced digital SmartBook, and an AI study tutor designed to take you from curious learner to career-ready pro.
        </p>

        <div
          ref={btnsRef}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "1rem",
            flexWrap: "wrap",
          }}
        >
          <button
            ref={exploreBtnRef}
            type="button"
            className="ev-cta-btn"
            onClick={() => {
              const section = document.getElementById("courses");
              if (section) {
                section.scrollIntoView({ behavior: "smooth", block: "start" });
              } else {
                navigate("/courses");
              }
            }}
            style={{
              padding: "0.92rem 2.15rem",
              borderRadius: 14,
              fontFamily: "inherit",
              fontSize: "0.96rem",
              fontWeight: 700,
              boxShadow: "var(--shadow-primary)",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.45rem",
            }}
          >
            <span className="ev-btn-sheen" aria-hidden="true" />
            <span style={{ position: "relative", zIndex: 1 }}>Explore Courses</span>
            <span className="ev-btn-icon" aria-hidden="true" style={{ position: "relative", zIndex: 1 }}>→</span>
          </button>

          <button
            ref={instructorBtnRef}
            type="button"
            className="saas-btn-outline"
            onClick={() => navigate("/become-instructor")}
            style={{
              padding: "0.9rem 2rem",
              borderRadius: 14,
              fontFamily: "inherit",
              fontSize: "0.95rem",
              fontWeight: 700,
              background: "rgba(255, 255, 255, 0.85)",
              borderColor: "rgba(15, 118, 110, 0.24)",
              color: "var(--text)",
              boxShadow: "var(--shadow-sm)",
            }}
          >
            Become an Instructor
          </button>
        </div>

        {/* 3D Layered Stats Grid */}
        <div
          ref={statsRef}
          className="hero-stats"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            gap: "1rem",
            marginTop: "3.4rem",
          }}
        >
          {STATS.map(([num, label]) => (
            <div
              key={label}
              className="glass-hero-card"
              style={{
                textAlign: "center",
                borderRadius: 18,
                padding: "1.15rem 1rem",
                transform: "translateZ(12px)",
              }}
            >
              <div
                style={{
                  fontSize: "clamp(1.55rem, 3vw, 2.05rem)",
                  fontWeight: 900,
                  color: "var(--primary)",
                  letterSpacing: "-0.02em",
                }}
              >
                {num}
              </div>
              <div
                style={{
                  fontSize: "0.82rem",
                  color: "var(--muted)",
                  marginTop: 2,
                  fontWeight: 600,
                }}
              >
                {label}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
