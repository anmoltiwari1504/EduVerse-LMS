import { useEffect, useRef } from "react";
import gsap from "gsap";

export default function Blog() {
  const pageRef = useRef(null);

  useEffect(() => {
    gsap.from(pageRef.current, {
      opacity: 0,
      y: 40,
      duration: 0.8,
    });
  }, []);

  return (
    <section ref={pageRef} className="rs-section" style={{ padding: "6rem 2rem", minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <div style={{ maxWidth: 1000, margin: "0 auto" }}>

        <h1 className="rs-h1" style={{ fontSize: "2.5rem", fontWeight: 800, marginBottom: "1rem" }}>
          Blog ✍️
        </h1>

        <p style={{ color: "var(--muted)", marginBottom: "2rem" }}>
          Latest articles and tutorials.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: "1.5rem" }}>
          
          <div style={{ padding: "1.5rem", border: "1px solid var(--border)", background: "var(--surface)", borderRadius: "16px", boxShadow: "var(--shadow-sm)" }}>
            <h3>React Guide</h3>
          </div>

          <div style={{ padding: "1.5rem", border: "1px solid var(--border)", background: "var(--surface)", borderRadius: "16px", boxShadow: "var(--shadow-sm)" }}>
            <h3>MERN Roadmap</h3>
          </div>

        </div>

      </div>
    </section>
  );
}