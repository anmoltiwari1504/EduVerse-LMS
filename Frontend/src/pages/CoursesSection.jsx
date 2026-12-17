import { useState, useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import CourseCard from "../components/CourseCard";
import SkeletonCard from "../components/SkeletonCard";
import API from "../services/api";
import { COURSES } from "../assets/assets";
import { Link } from "react-router-dom";

gsap.registerPlugin(ScrollTrigger);

export default function CoursesSection() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const headerRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(headerRef.current, {
        y: 30, opacity: 0, duration: 0.7, ease: "power3.out",
        scrollTrigger: { trigger: headerRef.current, start: "top 85%" },
      });
    });
    return () => ctx.revert();
  }, []);

  // same source as the /courses page, so the same courses, images and prices appear here
  useEffect(() => {
    API.get("/course", { params: { limit: 50 } })
      .then((res) => {
        const list = (res.data.courses || []).filter((c) => c.isPublished !== false);
        setCourses(list.slice(0, 6));
      })
      .catch(() => setCourses(COURSES.slice(0, 6)))
      .finally(() => {
        setLoading(false);
        requestAnimationFrame(() => ScrollTrigger.refresh());
      });
  }, []);

  return (
    <section id="courses" className="rs-section" style={{ padding: "6rem 2rem", background: "#12121f" }}>
      <div style={{ maxWidth: 1200, margin: "0 auto" }}>
        {/* Header */}
        <div ref={headerRef} style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: "3rem", gap: "1rem", flexWrap: "wrap" }}>
          <div>
            <p style={{ fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.12em", color: "#818cf8", fontWeight: 600, marginBottom: "0.75rem" }}>Featured Courses</p>
            <h2 style={{fontSize: "clamp(1.8rem,4vw,3rem)", fontWeight: 700, marginBottom: "0.25rem", lineHeight: 1.2 }}>
              Learn from the{" "}
              <span style={{ background: "linear-gradient(135deg,#818cf8,#c084fc)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Best</span>
            </h2>
            <p style={{ color: "#8b87a8", fontSize: "1rem", maxWidth: 540, lineHeight: 1.7, margin: 0 }}>Hand-picked courses taught by industry veterans</p>
          </div>
          <Link to="/courses" style={{ color: "#818cf8", fontSize: "0.85rem", fontWeight: 500, textDecoration: "none", flexShrink: 0 }}>View All Courses ↗</Link>
        </div>

        {/* Grid */}
        <div className="rs-auto-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(300px,1fr))", gap: "1.5rem" }}>
          {loading
            ? Array(6).fill(0).map((_, i) => <SkeletonCard key={i} />)
            : courses.map((c, i) => <CourseCard key={c._id} course={c} index={i} />)
          }
        </div>
      </div>
    </section>
  );
}
