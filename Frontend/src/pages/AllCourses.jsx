import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import CourseCard from "../components/CourseCard";
import SkeletonCard from "../components/SkeletonCard";
import { fetchPublishedCourses, getCachedCoursesSync } from "../utils/courseListCache";
import { COURSES } from "../assets/assets";

// Full course catalogue, opened from "View All Courses".
export default function AllCourses() {
  const initial = getCachedCoursesSync();
  const [courses, setCourses] = useState(() => initial || []);
  const [loading, setLoading] = useState(() => !initial);
  const pageRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    fetchPublishedCourses(50)
      .then((list) => {
        if (!cancelled) setCourses(list);
      })
      .catch(() => {
        if (!cancelled) setCourses((prev) => (prev.length ? prev : COURSES));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // GSAP: header rises in on open, then the course grid staggers in quickly
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(".ac-header > *", {
        y: 18,
        opacity: 0,
        duration: 0.35,
        stagger: 0.06,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
      gsap.from(".ac-bar", { scaleX: 0, transformOrigin: "left center", duration: 0.4, ease: "power2.out" });
    }, pageRef);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (loading || courses.length === 0) return;
    const ctx = gsap.context(() => {
      gsap.from(".ac-item", {
        y: 20,
        opacity: 0,
        duration: 0.28,
        stagger: 0.03,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    }, pageRef);
    return () => ctx.revert();
  }, [loading, courses.length]);

  return (
    <section ref={pageRef} className="rs-section" style={{ padding: "7rem 2rem 6rem", minHeight: "100vh", background: "#0a0a12" }}>
      <div style={{ maxWidth: 1200, margin: "0 auto" }}>
        <div className="ac-header" style={{ marginBottom: "1rem" }}>
          <p style={{ fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.12em", color: "#818cf8", fontWeight: 600, marginBottom: "0.75rem" }}>
            Course catalogue
          </p>
          <h1 className="rs-h1" style={{ fontSize: "clamp(2rem,4.5vw,3.2rem)", fontWeight: 700, lineHeight: 1.2, marginBottom: "0.75rem" }}>
            All{" "}
            <span style={{ background: "linear-gradient(135deg,#818cf8,#c084fc)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              Courses
            </span>
          </h1>
          <p style={{ color: "#8b87a8", fontSize: "1rem", maxWidth: 620, lineHeight: 1.7, margin: 0 }}>
            Every course on EduVerse, taught by industry veterans. Pick a course to see its lessons and start learning.
          </p>
        </div>
        <div className="ac-bar" style={{ height: 2, background: "linear-gradient(90deg,#4f46e5,#c084fc)", borderRadius: 2, marginBottom: "2.5rem" }} />

        <div className="rs-auto-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(300px,1fr))", gap: "1.5rem" }}>
          {loading
            ? Array(6).fill(0).map((_, i) => <SkeletonCard key={i} />)
            : courses.map((c, i) => (
                <div key={c._id} className="ac-item">
                  <CourseCard course={c} index={i} />
                </div>
              ))}
        </div>

        {!loading && courses.length === 0 && (
          <p style={{ color: "#8b87a8", textAlign: "center", padding: "3rem 0" }}>No courses are published yet. Check back soon.</p>
        )}
      </div>
    </section>
  );
}
