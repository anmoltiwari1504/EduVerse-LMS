import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";

const PLANS = [
  { name: "Free", price: "₹0", period: "/month", note: "Explore the platform and try courses at your own pace.", accent: "var(--primary)" },
  { name: "Pro", price: "₹499", period: "/month", note: "For learners who want steady progress every week.", accent: "var(--primary)", featured: true },
  { name: "Premium", price: "₹999", period: "/month", note: "For serious learners aiming for a career switch.", accent: "var(--primary)" },
];

export default function Pricing() {
  const pageRef = useRef(null);
  const cardsRef = useRef([]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".pr-eyebrow", { y: 16, opacity: 0, duration: 0.5 })
        .from(".pr-title span", { y: 60, opacity: 0, duration: 0.7, stagger: 0.08 }, "-=0.2")
        .from(".pr-sub", { y: 20, opacity: 0, duration: 0.6 }, "-=0.4")
        .from(cardsRef.current, { y: 70, opacity: 0, rotateX: -12, duration: 0.8, stagger: 0.15, ease: "back.out(1.4)" }, "-=0.3")
        .from(".pr-note", { opacity: 0, y: 12, duration: 0.5 }, "-=0.3");

      gsap.to(".pr-orb", { y: -24, x: 16, duration: 5, repeat: -1, yoyo: true, ease: "sine.inOut", stagger: 1.2 });
    }, pageRef);
    return () => ctx.revert();
  }, []);

  const lift = (el, up) =>
    gsap.to(el, { y: up ? -10 : 0, boxShadow: up ? "0 24px 60px rgba(45, 212, 191,0.25)" : "0 0 0 rgba(0,0,0,0)", duration: 0.35, ease: "power2.out" });

  return (
    <section
      ref={pageRef}
      className="rs-section"
      style={{ position: "relative", overflow: "hidden", padding: "6rem 2rem", minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}
    >
      <div style={{ position: "relative", maxWidth: 1080, margin: "0 auto", textAlign: "center" }}>
        <p className="pr-eyebrow" style={{ fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.14em", color: "var(--primary)", fontWeight: 700, marginBottom: "0.9rem" }}>
          Pricing
        </p>

        <h1 className="pr-title rs-h1" style={{ fontSize: "clamp(2rem,5vw,3.2rem)", fontWeight: 800, lineHeight: 1.15, marginBottom: "1rem" }}>
          {"Simple plans for ".split(" ").map((w, i) => <span key={`a${i}`} style={{ display: "inline-block", marginRight: "0.25em" }}>{w}</span>)}
          <span style={{ display: "inline-block", color: "var(--primary)" }}>
            every learner
          </span>
        </h1>

        <p className="pr-sub" style={{ color: "var(--muted)", maxWidth: 560, margin: "0 auto 3.2rem", lineHeight: 1.7, fontSize: "1rem" }}>
          Choose a plan that fits your learning journey. Individual courses are priced separately on the course catalogue.
        </p>

        <div className="rs-grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: "1.5rem", alignItems: "stretch", perspective: 1000 }}>
          {PLANS.map((plan, i) => (
            <div
              key={plan.name}
              ref={(el) => (cardsRef.current[i] = el)}
              onMouseEnter={(e) => lift(e.currentTarget, true)}
              onMouseLeave={(e) => lift(e.currentTarget, false)}
              style={{
                position: "relative",
                padding: plan.featured ? "2px" : "0",
                borderRadius: 18,
                background: plan.featured ? "var(--gradient-hero)" : "transparent",
                boxShadow: "var(--shadow-sm)",
              }}
            >
              <div style={{
                height: "100%",
                padding: "2rem 1.6rem",
                borderRadius: plan.featured ? 16 : 18,
                background: "var(--surface)",
                border: plan.featured ? "none" : "1px solid var(--border)",
                textAlign: "left",
                display: "flex",
                flexDirection: "column",
              }}>
                {plan.featured && (
                  <span style={{ alignSelf: "flex-start", fontSize: "0.7rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", background: "var(--primary)", color: "#fff", padding: "0.3rem 0.7rem", borderRadius: 999, marginBottom: "1rem" }}>
                    Most popular
                  </span>
                )}
                <div style={{ fontWeight: 700, fontSize: "1.15rem", color: plan.accent, marginBottom: "0.5rem" }}>{plan.name}</div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "0.3rem", marginBottom: "0.8rem" }}>
                  <span style={{ fontSize: "2.6rem", fontWeight: 800 }}>{plan.price}</span>
                  <span style={{ color: "var(--muted)", fontSize: "0.9rem" }}>{plan.period}</span>
                </div>
                <p style={{ color: "var(--muted)", lineHeight: 1.6, fontSize: "0.92rem", margin: "0 0 1.6rem", flexGrow: 1 }}>{plan.note}</p>
                <Link
                  to="/courses"
                  style={{
                    display: "block",
                    textAlign: "center",
                    textDecoration: "none",
                    padding: "0.8rem 1rem",
                    borderRadius: 10,
                    fontWeight: 600,
                    fontSize: "0.92rem",
                    color: plan.featured ? "#fff" : "var(--text)",
                    background: plan.featured ? "var(--primary)" : "var(--bg)",
                    border: plan.featured ? "none" : "1px solid var(--border)",
                  }}
                >
                  Browse courses
                </Link>
              </div>
            </div>
          ))}
        </div>

        <p className="pr-note" style={{ color: "var(--muted)", fontSize: "0.85rem", marginTop: "2.5rem" }}>
          Prices are shown in Indian Rupees (₹). Course checkout uses the price listed on each course.
        </p>
      </div>
    </section>
  );
}
