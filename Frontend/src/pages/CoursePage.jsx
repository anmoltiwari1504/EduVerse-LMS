import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { courseData } from "../data/courseData";
import { formatPrice } from "../data";
import { findCourseIdBySlug, getCourseAccessBySlug, applyCouponCode, dbSlugFor } from "../services/paymentService";
import { getCourseBySlug } from "../services/studentService";
import { getFreePreview } from "../services/instructorService";
import { fileUrl, readStoredUser } from "../utils/session";
import InstructorCard from "../components/InstructorCard";
import PaymentSuccess from "../components/PaymentSuccess";
import LoginModal from "../components/LoginModal";

gsap.registerPlugin(ScrollTrigger);

export default function CoursePage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const staticCourse = useMemo(
    () => courseData.find((item) => item.slug === slug),
    [slug],
  );

  const [openModule, setOpenModule] = useState(0);
  const [access, setAccess] = useState(null); // null = checking, true = enrolled, false = not enrolled
  const [enrollmentStatus, setEnrollmentStatus] = useState(null);
  const [paidOpen, setPaidOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null); // { code, price, discount, finalPrice }
  const [couponError, setCouponError] = useState("");
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const currentUser = readStoredUser();
  const isLoggedIn = !!localStorage.getItem("token");
  const isAdmin = currentUser?.role === "admin";
  // live course data from the database: instructor card and free-preview lectures (static courseData stays for layout)
  const [dbDetail, setDbDetail] = useState(null);
  const [loadedSlug, setLoadedSlug] = useState(null);
  const loadingCourse = !staticCourse && loadedSlug !== slug;
  const [preview, setPreview] = useState(null); // { title, videoUrl } of the free preview being played
  const [previewError, setPreviewError] = useState("");

  useEffect(() => {
    let alive = true;
    getCourseBySlug(dbSlugFor(slug))
      .then((r) => { if (alive) setDbDetail(r); })
      .catch(() => { if (alive) setDbDetail(null); })
      .finally(() => { if (alive) setLoadedSlug(slug); });
    return () => { alive = false; };
  }, [slug]);

  const course = useMemo(() => {
    if (staticCourse) return staticCourse;
    const db = dbDetail?.course;
    if (!db) return null;
    const outline = dbDetail?.outline || [];
    const grouped = new Map();
    for (const l of outline) {
      const sec = l.section || "Course Curriculum";
      if (!grouped.has(sec)) grouped.set(sec, []);
      grouped.get(sec).push(l.title);
    }
    const modules = grouped.size
      ? Array.from(grouped.entries()).map(([title, lessons]) => ({ title, lessons }))
      : [{ title: "Course Curriculum", lessons: ["Course content will be available after enrollment"] }];

    return {
      slug: db.slug || db._id,
      title: db.title,
      description: db.description,
      level: db.level || "Beginner",
      duration: db.duration || "Self-paced",
      instructor: db.instructor || dbDetail?.instructor?.name || "Instructor",
      students: `${db.students || 0} Learners`,
      rating: (db.ratingsAverage || 4.8).toFixed(1),
      thumbnail: db.thumbnail ? fileUrl(db.thumbnail) : "",
      price: db.price ?? 0,
      benefits: [
        "Full lifetime access to all lessons",
        "Certificate of completion",
        "Assignments, quizzes & practical projects",
        "Instructor guidance and Q&A support",
      ],
      modules,
      tools: [db.category || "Core Skills", db.level || "All Levels"],
    };
  }, [staticCourse, dbDetail]);

  const playFreePreview = async (lecture) => {
    if (!dbDetail?.course?._id) return;
    setPreviewError("");
    try {
      const r = await getFreePreview(dbDetail.course._id, lecture.id);
      setPreview({ title: lecture.title, videoUrl: r?.lecture?.videoUrl || r?.videoUrl || "" });
    } catch (err) {
      setPreviewError(err?.response?.data?.message || "This preview is not available.");
    }
  };

  // does this student already own the course?
  useEffect(() => {
    if (!course) return;
    let alive = true;
    getCourseAccessBySlug(course.slug)
      .then((r) => {
        if (!alive) return;
        setAccess(r.hasAccess);
        setEnrollmentStatus(r.enrollmentStatus || null);
      })
      .catch(() => {
        if (alive) {
          setAccess(false);
          setEnrollmentStatus(null);
        }
      });
    return () => { alive = false; };
  }, [course]);

  const handleContinue = useCallback(() => {
    setPaidOpen(false);
    if (access) navigate(`/course/${course.slug}/learn`);
  }, [navigate, course, access]);

  // enrolled -> open the lesson page; not logged in -> open login modal; pending -> wait; not enrolled -> go to checkout page
  const handlePrimary = () => {
    if (!isLoggedIn) {
      setLoginOpen(true);
      return;
    }
    if (access === null || enrollmentStatus === "pending") return;
    if (access) navigate(`/course/${course.slug}/learn`);
    else navigate(`/course/${course.slug}/checkout`);
  };

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCouponError("");
    if (!isLoggedIn) {
      setLoginOpen(true);
      return;
    }
    setApplyingCoupon(true);
    try {
      const courseId = dbDetail?.course?._id || (await findCourseIdBySlug(course.slug));
      if (!courseId) {
        setCouponError("Course is not available for online checkout yet.");
        return;
      }
      const res = await applyCouponCode(courseId, code);
      setAppliedCoupon(res);
      setCouponInput(res.code);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err?.response?.data?.message || "Invalid coupon code");
    } finally {
      setApplyingCoupon(false);
    }
  };

  const heroRef = useRef(null);
  const contentRef = useRef(null);
  const sidebarRef = useRef(null);

  useEffect(() => {
    if (!course) return;

    const ctx = gsap.context(() => {
      gsap.from(".course-hero-left", {
        y: 60,
        opacity: 0,
        duration: 1,
        ease: "power3.out",
      });

      gsap.from(".course-hero-right", {
        x: 80,
        opacity: 0,
        duration: 1,
        delay: 0.2,
        ease: "power3.out",
      });

      gsap.utils.toArray(".reveal-section").forEach((section) => {
        gsap.from(section, {
          y: 60,
          opacity: 0,
          duration: 0.9,
          ease: "power3.out",
          scrollTrigger: {
            trigger: section,
            start: "top 85%",
          },
        });
      });
    });

    return () => ctx.revert();
  }, [course]);

  if (!course) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0a0a12",
          color: "#fff",
        }}
      >
        {loadingCourse ? "Loading course…" : "Course not found."}
      </div>
    );
  }

  const cardStyle = {
    background: "rgba(255,255,255,0.03)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 24,
    padding: "1.5rem",
    backdropFilter: "blur(20px)",
  };

  return (
    <div
      style={{
        background: "#0a0a12",
        color: "#f1f0ff",
        minHeight: "100vh",
      }}
    >
      {/* HERO */}
      <section
        ref={heroRef}
        className="cp-hero"
        style={{
          padding: "8rem 2rem 4rem",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(circle at top left, rgba(79,70,229,0.2), transparent 45%)",
          }}
        />

        <div
          className="rs-split"
          style={{
            maxWidth: 1300,
            margin: "0 auto",
            display: "grid",
            gridTemplateColumns: "1.2fr 0.8fr",
            gap: "3rem",
            alignItems: "center",
          }}
        >
          <div className="course-hero-left">
            <div
              style={{
                display: "inline-flex",
                padding: "0.45rem 1rem",
                borderRadius: 999,
                background: "rgba(79,70,229,0.12)",
                border: "1px solid rgba(129,140,248,0.2)",
                marginBottom: "1.5rem",
                color: "#a5b4fc",
                fontSize: "0.8rem",
              }}
            >
              {course.level} Level
            </div>

            <h1
              className="rs-h1"
              style={{
                fontSize: "clamp(2.5rem,5vw,4.8rem)",
                lineHeight: 1.1,
                fontWeight: 900,
                marginBottom: "1rem",
              }}
            >
              {course.title}
            </h1>

            <p
              style={{
                color: "#8b87a8",
                fontSize: "1.05rem",
                lineHeight: 1.8,
                maxWidth: 700,
                marginBottom: "2rem",
              }}
            >
              {course.description}
            </p>

            <div
              style={{
                display: "flex",
                gap: "1rem",
                flexWrap: "wrap",
                marginBottom: "2rem",
              }}
            >
              {[course.students, `${course.rating} Rating`, course.duration].map(
                (item) => (
                  <div
                    key={item}
                    style={{
                      padding: "0.9rem 1.2rem",
                      background: "rgba(255,255,255,0.03)",
                      borderRadius: 14,
                      border: "1px solid rgba(255,255,255,0.08)",
                      color: "#c4c1da",
                    }}
                  >
                    {item}
                  </div>
                ),
              )}
            </div>

            <button
              onClick={handlePrimary}
              disabled={(isLoggedIn && access === null) || enrollmentStatus === "pending"}
              style={{
                background: enrollmentStatus === "pending"
                  ? "rgba(245,158,11,0.18)"
                  : "linear-gradient(135deg,#4f46e5,#7c3aed)",
                border: enrollmentStatus === "pending" ? "1px solid rgba(245,158,11,0.4)" : "none",
                color: enrollmentStatus === "pending" ? "#fcd34d" : "white",
                padding: "1rem 2rem",
                borderRadius: 14,
                cursor: enrollmentStatus === "pending" ? "default" : "pointer",
                fontWeight: 700,
                fontSize: "0.95rem",
              }}
            >
              {!isLoggedIn
                ? "Login to Enroll"
                : access === null
                  ? "Checking…"
                  : access
                    ? (isAdmin ? "Preview Course →" : "Start Learning →")
                    : enrollmentStatus === "pending"
                      ? "Pending Admin Verification"
                      : "Enroll Now"}
            </button>
          </div>

          <div className="course-hero-right">
            <div
              style={{
                borderRadius: 30,
                overflow: "hidden",
                border: "1px solid rgba(255,255,255,0.08)",
                background: "rgba(255,255,255,0.03)",
                boxShadow: "0 30px 80px rgba(0,0,0,0.45)",
              }}
            >
            {course.thumbnail ? (
              <img
                src={fileUrl(course.thumbnail)}
                alt={course.title}
                style={{
                  width: "100%",
                  display: "block",
                  objectFit: "cover",
                }}
              />
            ) : (
              <div style={{ aspectRatio: "16/9", display: "grid", placeItems: "center", fontSize: "3rem", opacity: 0.4 }}>
                📚
              </div>
            )}
            </div>
          </div>
        </div>
      </section>

      {/* CONTENT */}
      <section
        ref={contentRef}
        className="rs-split cp-content"
        style={{
          maxWidth: 1300,
          margin: "0 auto",
          padding: "0 2rem 6rem",
          display: "grid",
          gridTemplateColumns: "1fr 360px",
          gap: "2rem",
        }}
      >
        {/* LEFT */}
        <div>
          {/* OVERVIEW */}
          <div className="reveal-section cp-card" style={{ ...cardStyle, marginBottom: "2rem" }}>
            <h2 className="rs-h2" style={{ marginBottom: "1rem", fontSize: "1.7rem" }}>
              Course Overview
            </h2>

            <p
              style={{
                color: "#8b87a8",
                lineHeight: 1.9,
              }}
            >
              {course.description}
            </p>
          </div>

          {/* BENEFITS */}
          <div className="reveal-section" style={{ marginBottom: "2rem" }}>
            <h2 className="rs-h2" style={{ marginBottom: "1.5rem", fontSize: "1.7rem" }}>
              What You'll Learn
            </h2>

            <div
              className="rs-auto-grid"
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))",
                gap: "1rem",
              }}
            >
              {course.benefits.map((benefit, index) => (
                <div
                  key={index}
                  className="cp-card"
                  style={{
                    ...cardStyle,
                    transition: "all 0.3s ease",
                  }}
                >
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 12,
                      background:
                        "linear-gradient(135deg,#4f46e5,#7c3aed)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      marginBottom: "1rem",
                    }}
                  >
                    ✓
                  </div>

                  <div
                    style={{
                      fontWeight: 600,
                      lineHeight: 1.7,
                    }}
                  >
                    {benefit}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* MODULES */}
          <div className="reveal-section" style={{ marginBottom: "2rem" }}>
            <h2 className="rs-h2" style={{ marginBottom: "1.5rem", fontSize: "1.7rem" }}>
              Course Modules
            </h2>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "1rem",
              }}
            >
              {course.modules.map((module, index) => {
                const open = openModule === index;

                return (
                  <div
                    key={index}
                    style={{
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.08)",
                      borderRadius: 20,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      className="cp-module-head"
                      onClick={() => setOpenModule(open ? null : index)}
                      style={{
                        padding: "1.2rem 1.5rem",
                        cursor: "pointer",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, marginBottom: 4 }}>
                          {module.title}
                        </div>
                        <div style={{ color: "#8b87a8", fontSize: "0.85rem" }}>
                          {module.lessons.length} Lessons
                        </div>
                      </div>

                      <div
                        style={{
                          fontSize: "1.2rem",
                          transform: open ? "rotate(45deg)" : "rotate(0deg)",
                          transition: "0.3s",
                        }}
                      >
                        +
                      </div>
                    </div>

                    {open && (
                      <div
                        className="cp-module-body"
                        style={{
                          padding: "0 1.5rem 1.5rem",
                        }}
                      >
                        {module.lessons.map((lesson, lessonIndex) => (
                          <div
                            key={lessonIndex}
                            style={{
                              padding: "0.8rem 0",
                              borderBottom:
                                lessonIndex !== module.lessons.length - 1
                                  ? "1px solid rgba(255,255,255,0.05)"
                                  : "none",
                              color: "#c4c1da",
                            }}
                          >
                            • {lesson}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* TOOLS */}
          <div className="reveal-section cp-card" style={cardStyle}>
            <h2 className="rs-h2" style={{ marginBottom: "1.5rem", fontSize: "1.7rem" }}>
              Tools Covered
            </h2>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "0.8rem",
              }}
            >
              {course.tools.map((tool) => (
                <span
                  key={tool}
                  style={{
                    padding: "0.7rem 1rem",
                    borderRadius: 999,
                    background: "rgba(79,70,229,0.12)",
                    border: "1px solid rgba(129,140,248,0.18)",
                    color: "#a5b4fc",
                    fontSize: "0.85rem",
                  }}
                >
                  {tool}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* SIDEBAR */}
        <div>
          <div
            ref={sidebarRef}
            className="rs-sidebar cp-sidebar-box"
            style={{
              position: "sticky",
              top: 120,
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: 28,
              padding: "1.6rem",
              backdropFilter: "blur(20px)",
            }}
          >
            <div
              style={{
                fontSize: "2rem",
                fontWeight: 800,
                marginBottom: "1rem",
              }}
            >
              {appliedCoupon ? (
                <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
                  <span>{formatPrice(appliedCoupon.finalPrice)}</span>
                  <span style={{ fontSize: "1rem", color: "#8b87a8", textDecoration: "line-through", fontWeight: 500 }}>
                    {formatPrice(appliedCoupon.price)}
                  </span>
                  <span style={{ fontSize: "0.82rem", color: "#22c55e", fontWeight: 600 }}>
                    -{formatPrice(appliedCoupon.discount)} off
                  </span>
                </div>
              ) : (
                formatPrice(dbDetail?.course?.price ?? course.price ?? 0)
              )}
            </div>

            {!access && enrollmentStatus !== "pending" && !isAdmin && (
              <div style={{ marginBottom: "1rem" }}>
                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Coupon code"
                    disabled={!!appliedCoupon || applyingCoupon}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: "0.6rem 0.8rem",
                      borderRadius: 10,
                      border: "1px solid rgba(255,255,255,0.12)",
                      background: "rgba(255,255,255,0.04)",
                      color: "#f1f0ff",
                      fontSize: "0.85rem",
                      outline: "none",
                    }}
                  />
                  {appliedCoupon ? (
                    <button
                      type="button"
                      onClick={() => { setAppliedCoupon(null); setCouponInput(""); setCouponError(""); }}
                      style={{
                        padding: "0.6rem 0.9rem",
                        borderRadius: 10,
                        border: "1px solid rgba(255,255,255,0.15)",
                        background: "transparent",
                        color: "#fca5a5",
                        fontSize: "0.82rem",
                        cursor: "pointer",
                      }}
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={applyingCoupon || !couponInput.trim()}
                      style={{
                        padding: "0.6rem 0.9rem",
                        borderRadius: 10,
                        border: "1px solid rgba(129,140,248,0.35)",
                        background: "rgba(79,70,229,0.2)",
                        color: "#a5b4fc",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        cursor: applyingCoupon || !couponInput.trim() ? "not-allowed" : "pointer",
                      }}
                    >
                      {applyingCoupon ? "…" : "Apply"}
                    </button>
                  )}
                </div>
                {couponError && <div style={{ color: "#fca5a5", fontSize: "0.78rem", marginTop: 6 }}>{couponError}</div>}
                {appliedCoupon && <div style={{ color: "#86efac", fontSize: "0.78rem", marginTop: 6 }}>Coupon {appliedCoupon.code} applied!</div>}
              </div>
            )}

            <button
              onClick={handlePrimary}
              disabled={(isLoggedIn && access === null) || enrollmentStatus === "pending"}
              style={{
                width: "100%",
                padding: "1rem",
                borderRadius: 14,
                border: enrollmentStatus === "pending" ? "1px solid rgba(245,158,11,0.4)" : "none",
                cursor: (isLoggedIn && access === null) ? "wait" : enrollmentStatus === "pending" ? "default" : "pointer",
                opacity: (isLoggedIn && access === null) ? 0.7 : 1,
                background: enrollmentStatus === "pending"
                  ? "rgba(245,158,11,0.18)"
                  : "linear-gradient(135deg,#4f46e5,#7c3aed)",
                color: enrollmentStatus === "pending" ? "#fcd34d" : "white",
                fontWeight: 700,
                marginBottom: "1.5rem",
              }}
            >
              {!isLoggedIn
                ? "Login to Enroll"
                : access === null
                  ? "Checking…"
                  : access
                    ? (isAdmin ? "Preview Course" : "Start Learning")
                    : enrollmentStatus === "pending"
                      ? "Pending Admin Verification"
                      : "Enroll Now"}
            </button>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "1rem",
              }}
            >
              {[
                ["Duration", course.duration],
                ["Instructor", course.instructor],
                ["Level", course.level],
              ].map(([label, value]) => (
                <div
                  key={label}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    color: "#c4c1da",
                    borderBottom: "1px solid rgba(255,255,255,0.05)",
                    paddingBottom: "0.8rem",
                  }}
                >
                  <span>{label}</span>
                  <span>{value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {dbDetail && (dbDetail.instructor || dbDetail.outline?.some((l) => l.isFreePreview)) && (
        <section style={{ maxWidth: 1100, margin: "0 auto", padding: "0 1.5rem 3rem", display: "grid", gap: "1.5rem" }}>
          <InstructorCard instructor={dbDetail.instructor} />
          {dbDetail.outline?.some((l) => l.isFreePreview) && (
            <div style={{ background: "rgba(255,255,255,0.035)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16, padding: "1.25rem" }}>
              <h3 style={{ margin: "0 0 0.75rem", fontSize: "1.05rem" }}>Free preview lessons</h3>
              <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
                {dbDetail.outline.filter((l) => l.isFreePreview).map((l) => (
                  <li key={l.id}>
                    <button
                      type="button"
                      onClick={() => playFreePreview(l)}
                      style={{ width: "100%", textAlign: "left", padding: "0.7rem 0.9rem", borderRadius: 10, border: "1px solid rgba(255,255,255,0.08)", background: "transparent", color: "#f1f0ff", cursor: "pointer", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}
                    >
                      <span>{l.title}</span>
                      <span style={{ color: "#818cf8", fontSize: "0.85rem" }}>{l.section}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {previewError && <p style={{ color: "#fca5a5", marginTop: 10 }}>{previewError}</p>}
              {preview && (
                <div style={{ marginTop: "1rem" }}>
                  <div style={{ marginBottom: 6, color: "#c4c1da" }}>{preview.title}</div>
                  {preview.videoUrl ? (
                    <video key={preview.videoUrl} controls preload="metadata" src={fileUrl(preview.videoUrl)} style={{ width: "100%", borderRadius: 12, background: "#000" }} />
                  ) : (
                    <p style={{ color: "#8b87a8" }}>This preview has no video yet.</p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {paidOpen && (
        <PaymentSuccess
          title={course.title}
          pending={enrollmentStatus === "pending" && !access}
          onContinue={handleContinue}
        />
      )}

      {loginOpen && (
        <LoginModal
          initialMode="login"
          onClose={() => {
            setLoginOpen(false);
            if (localStorage.getItem("token") && course) {
              setAccess(null);
              getCourseAccessBySlug(course.slug)
                .then((r) => {
                  setAccess(r.hasAccess);
                  setEnrollmentStatus(r.enrollmentStatus || null);
                })
                .catch(() => {
                  setAccess(false);
                  setEnrollmentStatus(null);
                });
            }
          }}
        />
      )}
    </div>
  );
}
