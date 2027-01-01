import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { courseData } from "../data/courseData";
import { formatPrice } from "../data";
import { getCourseBySlug } from "../services/studentService";
import {
  applyCouponCode,
  dbSlugFor,
  findCourseIdBySlug,
  getCourseAccessBySlug,
  initiatePayment,
} from "../services/paymentService";
import { fileUrl, readStoredUser } from "../utils/session";
import LoginModal from "../components/LoginModal";

export default function CheckoutPage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const staticCourse = useMemo(() => courseData.find((c) => c.slug === slug), [slug]);
  const [dbCourse, setDbCourse] = useState(null);
  const [loadedSlug, setLoadedSlug] = useState(null);
  const loading = !staticCourse && loadedSlug !== slug;

  const [access, setAccess] = useState(null);
  const [enrollmentStatus, setEnrollmentStatus] = useState(null);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState("");
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);

  const isLoggedIn = !!localStorage.getItem("token");
  const currentUser = readStoredUser();
  const isAdmin = currentUser?.role === "admin";

  useEffect(() => {
    let alive = true;
    getCourseBySlug(dbSlugFor(slug))
      .then((r) => {
        if (alive) setDbCourse(r?.course || null);
      })
      .catch(() => {
        if (alive) setDbCourse(null);
      })
      .finally(() => {
        if (alive) setLoadedSlug(slug);
      });
    return () => {
      alive = false;
    };
  }, [slug]);

  useEffect(() => {
    let alive = true;
    getCourseAccessBySlug(slug)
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
    return () => {
      alive = false;
    };
  }, [slug]);

  const course = useMemo(() => {
    if (dbCourse) {
      return {
        _id: dbCourse._id,
        slug: dbCourse.slug || slug,
        title: dbCourse.title,
        description: dbCourse.description,
        category: dbCourse.category || "Course",
        level: dbCourse.level || "Beginner",
        duration: dbCourse.duration || "Self-paced",
        instructor: dbCourse.instructor || "Instructor",
        thumbnail: dbCourse.thumbnail ? fileUrl(dbCourse.thumbnail) : "",
        price: dbCourse.price ?? 0,
      };
    }
    if (staticCourse) {
      return {
        _id: null,
        slug: staticCourse.slug,
        title: staticCourse.title,
        description: staticCourse.description,
        category: staticCourse.category || "Course",
        level: staticCourse.level || "Beginner",
        duration: staticCourse.duration || "Self-paced",
        instructor: staticCourse.instructor || "Instructor",
        thumbnail: staticCourse.thumbnail ? fileUrl(staticCourse.thumbnail) : "",
        price: staticCourse.price ?? 0,
      };
    }
    return null;
  }, [dbCourse, staticCourse, slug]);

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
      const courseId = course?._id || (await findCourseIdBySlug(slug));
      if (!courseId) {
        setCouponError("This course is not available for online checkout yet.");
        return;
      }
      const res = await applyCouponCode(courseId, code);
      setAppliedCoupon(res);
      setCouponInput(res.code);
      toast.success(`Coupon ${res.code} applied`);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err?.response?.data?.message || "Invalid coupon code");
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handlePayNow = async () => {
    setPayError("");
    if (!isLoggedIn) {
      setLoginOpen(true);
      return;
    }
    if (isAdmin) {
      setPayError("Administrators already have access and cannot purchase courses.");
      return;
    }
    if (access) {
      navigate(`/course/${slug}/learn`);
      return;
    }
    if (enrollmentStatus === "pending" || submitted) {
      return;
    }

    setPaying(true);
    let courseId = course?._id;
    try {
      if (!courseId) courseId = await findCourseIdBySlug(slug);
    } catch (err) {
      setPaying(false);
      setPayError(err?.response?.data?.message || "Could not reach the server.");
      return;
    }

    if (!courseId) {
      setPaying(false);
      setPayError("Course is not published in the database yet.");
      return;
    }

    await initiatePayment(
      courseId,
      () => {
        setPaying(false);
        setEnrollmentStatus("pending");
        setSubmitted(true);
        toast.success("Payment successful! Your enrollment is awaiting admin approval.");
      },
      (err) => {
        setPaying(false);
        const msg = err?.message || "Payment could not be completed.";
        setPayError(msg);
        toast.error(msg);
      },
      appliedCoupon?.code
    );
  };

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "var(--bg)", color: "var(--muted)" }}>
        Loading checkout…
      </div>
    );
  }

  if (!course) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "var(--bg)", color: "var(--text)" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "1.3rem", fontWeight: 700, marginBottom: 10 }}>Course not found</div>
          <Link to="/courses" style={{ color: "var(--primary)", fontWeight: 600 }}>Browse all courses</Link>
        </div>
      </div>
    );
  }

  const basePrice = course.price ?? 0;
  const finalPrice = appliedCoupon ? appliedCoupon.finalPrice : basePrice;
  const isPending = submitted || enrollmentStatus === "pending";

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)", padding: "7rem 1.5rem 4rem" }}>
      <div style={{ maxWidth: 1120, margin: "0 auto" }}>
        <div style={{ marginBottom: "1.5rem", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <div>
            <Link to={`/course/${slug}`} style={{ color: "var(--primary)", textDecoration: "none", fontSize: "0.88rem", fontWeight: 600 }}>
              ← Back to course details
            </Link>
            <h1 style={{ fontSize: "clamp(1.6rem,3vw,2.2rem)", fontWeight: 800, marginTop: 6 }}>
              Course Checkout
            </h1>
          </div>
          <span style={{ padding: "0.35rem 0.85rem", borderRadius: 999, background: "var(--primary-soft)", border: "1px solid rgba(15, 118, 110,0.25)", color: "var(--primary)", fontSize: "0.8rem", fontWeight: 600 }}>
            Razorpay Secure Checkout (Test Mode)
          </span>
        </div>

        <div className="rs-split" style={{ display: "grid", gridTemplateColumns: "1.15fr 0.85fr", gap: "2rem", alignItems: "start" }}>
          {/* LEFT SIDE: Course information & short description (no preview controls) */}
          <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 22, overflow: "hidden", boxShadow: "var(--shadow-sm)" }}>
            {course.thumbnail ? (
              <img src={course.thumbnail} alt={course.title} style={{ width: "100%", aspectRatio: "16/9", objectFit: "cover", display: "block" }} />
            ) : (
              <div style={{ aspectRatio: "16/9", display: "grid", placeItems: "center", fontSize: "3rem", background: "var(--surface-subtle)" }}>
                📚
              </div>
            )}
            <div style={{ padding: "1.6rem" }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: "0.9rem" }}>
                <span style={{ padding: "0.28rem 0.7rem", borderRadius: 999, background: "var(--primary-soft)", color: "var(--primary)", fontSize: "0.78rem", fontWeight: 600 }}>
                  {course.category}
                </span>
                <span style={{ padding: "0.28rem 0.7rem", borderRadius: 999, background: "var(--surface-subtle)", color: "var(--muted)", fontSize: "0.78rem", fontWeight: 500 }}>
                  {course.level}
                </span>
                <span style={{ padding: "0.28rem 0.7rem", borderRadius: 999, background: "var(--surface-subtle)", color: "var(--muted)", fontSize: "0.78rem", fontWeight: 500 }}>
                  {course.duration}
                </span>
              </div>
              <h2 style={{ fontSize: "1.45rem", fontWeight: 800, marginBottom: "0.6rem" }}>{course.title}</h2>
              <div style={{ fontSize: "0.88rem", color: "var(--primary)", fontWeight: 600, marginBottom: "1rem" }}>
                Instructor: {course.instructor}
              </div>
              <p style={{ color: "var(--muted)", fontSize: "0.95rem", lineHeight: 1.7 }}>
                {course.description}
              </p>
            </div>
          </div>

          {/* RIGHT SIDE: Payment details & Razorpay option */}
          <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 22, padding: "1.6rem", position: "sticky", top: 100, boxShadow: "var(--shadow-sm)" }}>
            <h3 style={{ fontSize: "1.15rem", fontWeight: 700, marginBottom: "1.2rem" }}>Payment Summary</h3>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", paddingBottom: "1rem", borderBottom: "1px solid var(--border)", marginBottom: "1rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--muted)", fontSize: "0.92rem" }}>
                <span>Course Price</span>
                <span>{formatPrice(basePrice)}</span>
              </div>
              {appliedCoupon && (
                <div style={{ display: "flex", justifyContent: "space-between", color: "#047857", fontWeight: 600, fontSize: "0.92rem" }}>
                  <span>Coupon ({appliedCoupon.code})</span>
                  <span>-{formatPrice(appliedCoupon.discount)}</span>
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: "1.25rem", paddingTop: "0.4rem" }}>
                <span>Total Payable</span>
                <span style={{ color: "var(--primary)" }}>{formatPrice(finalPrice)}</span>
              </div>
            </div>

            {!isPending && !access && !isAdmin && (
              <div style={{ marginBottom: "1.2rem" }}>
                <div style={{ fontSize: "0.8rem", color: "var(--muted)", marginBottom: 6 }}>Have a coupon code?</div>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    disabled={!!appliedCoupon || applyingCoupon}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: "0.65rem 0.85rem",
                      borderRadius: 10,
                      border: "1px solid var(--border)",
                      background: "var(--bg)",
                      color: "var(--text)",
                      fontSize: "0.86rem",
                      outline: "none",
                    }}
                  />
                  {appliedCoupon ? (
                    <button
                      type="button"
                      onClick={() => { setAppliedCoupon(null); setCouponInput(""); setCouponError(""); }}
                      style={{
                        padding: "0.65rem 0.9rem",
                        borderRadius: 10,
                        border: "1px solid rgba(239,68,68,0.35)",
                        background: "var(--danger-soft)",
                        color: "#B91C1C",
                        fontSize: "0.84rem",
                        fontWeight: 600,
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
                        padding: "0.65rem 1rem",
                        borderRadius: 10,
                        border: "1px solid rgba(15, 118, 110,0.3)",
                        background: "var(--primary-soft)",
                        color: "var(--primary)",
                        fontSize: "0.84rem",
                        fontWeight: 600,
                        cursor: applyingCoupon || !couponInput.trim() ? "not-allowed" : "pointer",
                      }}
                    >
                      {applyingCoupon ? "…" : "Apply"}
                    </button>
                  )}
                </div>
                {couponError && <div style={{ color: "#B91C1C", fontSize: "0.8rem", marginTop: 6 }}>{couponError}</div>}
              </div>
            )}

            {isPending ? (
              <div
                role="status"
                style={{
                  padding: "1rem",
                  borderRadius: 14,
                  background: "var(--warning-soft)",
                  border: "1px solid rgba(245,158,11,0.35)",
                  color: "#B45309",
                  fontSize: "0.92rem",
                  lineHeight: 1.6,
                  marginBottom: "1rem",
                }}
              >
                <strong>Payment successful!</strong> Your enrollment is awaiting admin approval. You will receive an email as soon as access is granted.
              </div>
            ) : access ? (
              <button
                type="button"
                onClick={() => navigate(`/course/${slug}/learn`)}
                style={{
                  width: "100%",
                  padding: "1rem",
                  borderRadius: 14,
                  border: "none",
                  background: "var(--success)",
                  color: "#fff",
                  fontWeight: 700,
                  fontSize: "1rem",
                  cursor: "pointer",
                }}
              >
                Already Enrolled — Start Learning →
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePayNow}
                disabled={paying}
                style={{
                  width: "100%",
                  padding: "1rem",
                  borderRadius: 14,
                  border: "none",
                  background: "var(--primary)",
                  color: "#fff",
                  fontWeight: 700,
                  fontSize: "1rem",
                  cursor: paying ? "wait" : "pointer",
                  opacity: paying ? 0.75 : 1,
                }}
              >
                {!isLoggedIn ? "Login to Pay Now" : paying ? "Opening Razorpay…" : `Pay Now (${formatPrice(finalPrice)})`}
              </button>
            )}

            {payError && (
              <div role="alert" style={{ marginTop: 12, padding: "0.75rem 1rem", borderRadius: 10, background: "var(--danger-soft)", border: "1px solid rgba(239,68,68,0.3)", color: "#B91C1C", fontSize: "0.85rem" }}>
                {payError}
              </div>
            )}

            <div style={{ marginTop: "1rem", fontSize: "0.78rem", color: "var(--muted)", lineHeight: 1.55 }}>
              Payments are processed securely via Razorpay. Course access is unlocked after administrator approval.
            </div>
          </div>
        </div>
      </div>

      {loginOpen && (
        <LoginModal
          initialMode="login"
          onClose={() => {
            setLoginOpen(false);
            if (localStorage.getItem("token")) {
              getCourseAccessBySlug(slug)
                .then((r) => {
                  setAccess(r.hasAccess);
                  setEnrollmentStatus(r.enrollmentStatus || null);
                })
                .catch(() => {});
            }
          }}
        />
      )}
    </div>
  );
}
