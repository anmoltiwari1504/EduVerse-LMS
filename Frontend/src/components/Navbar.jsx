import { useState, useEffect, useRef } from "react";
import gsap from "gsap";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import LoginModal from "../components/LoginModal";
import API from "../services/api";
import { USER_UPDATED_EVENT, fileUrl } from "../utils/session";
import { useGsapButton } from "../hooks/useGsapButton";

const NAV_LINKS = [
  { label: "Home", to: "/" },
  { label: "Courses", to: "/courses" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/Contact" },
];

// Links shown in the profile menu, by account role.
function getMenuLinks(role) {
  if (role === "student") {
    return [
      { label: "My dashboard", to: "/student" },
      { label: "My profile", to: "/student/profile" },
      { label: "SmartBook", to: "/student/smartbook" },
    ];
  }
  if (role === "instructor") {
    return [{ label: "Instructor dashboard", to: "/instructor" }];
  }
  if (role === "admin") {
    return [{ label: "Admin panel", to: "/anmol" }];
  }
  return [];
}

function readStoredUser() {
  try {
    const raw = localStorage.getItem("user");
    if (!raw || raw === "undefined" || raw === "null") return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export default function Navbar({ visible }) {
  const [user, setUser] = useState(readStoredUser);
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const navRef = useRef(null);
  const linksWrapRef = useRef(null);
  const pillRef = useRef(null);
  const profileMenuRef = useRef(null);
  const registerBtnRef = useGsapButton({ scale: 1.03, y: -1 });
  const menuLinks = getMenuLinks(user?.role);

  useEffect(() => {
    const sync = () => setUser(readStoredUser());
    window.addEventListener(USER_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(USER_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (!profileOpen) return undefined;
    const onPointerDown = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) setProfileOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [profileOpen]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (visible && navRef.current) {
      gsap.fromTo(
        navRef.current,
        { y: -64, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.65, ease: "power3.out", delay: 0.08 }
      );
    }
  }, [visible]);

  const moveLiquidPill = (target) => {
    const wrap = linksWrapRef.current;
    const pill = pillRef.current;
    if (!wrap || !pill || !target) return;
    const wrapRect = wrap.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    gsap.to(pill, {
      x: targetRect.left - wrapRect.left,
      width: targetRect.width,
      opacity: 1,
      duration: reduced ? 0 : 0.36,
      ease: "power3.out",
      overwrite: "auto",
    });
  };

  const hideLiquidPill = () => {
    const pill = pillRef.current;
    if (!pill) return;
    const activeEl = linksWrapRef.current?.querySelector('[data-active="true"]');
    if (activeEl) {
      moveLiquidPill(activeEl);
      return;
    }
    gsap.to(pill, { opacity: 0, duration: 0.25, ease: "power2.out", overwrite: "auto" });
  };

  useEffect(() => {
    const activeEl = linksWrapRef.current?.querySelector('[data-active="true"]');
    if (activeEl) moveLiquidPill(activeEl);
    else if (pillRef.current) gsap.set(pillRef.current, { opacity: 0 });
  }, [location.pathname]);

  function openLogin() {
    setAuthMode("login");
    setShowAuthModal(true);
    setMobileOpen(false);
  }

  function openRegister() {
    setAuthMode("register");
    setShowAuthModal(true);
    setMobileOpen(false);
  }

  function handleLogout() {
    API.post("/auth/logout").catch(() => {});
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setMobileOpen(false);
    setProfileOpen(false);
    navigate("/");
    setUser(null);
    toast.info("Log Out Successfully");
  }

  const isActive = (to) => {
    if (to === "/") return location.pathname === "/";
    return location.pathname.toLowerCase().startsWith(to.toLowerCase());
  };

  return (
    <>
      <nav
        ref={navRef}
        className="rs-nav glass-navbar"
        aria-label="Primary navigation"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 100,
          padding: scrolled ? "0.7rem 2rem" : "0.95rem 2rem",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          boxShadow: scrolled ? "0 8px 28px rgba(11, 31, 42, 0.08)" : "none",
          background: scrolled ? "rgba(255, 255, 255, 0.88)" : "rgba(255, 255, 255, 0.68)",
          opacity: 0,
          transition: "box-shadow 0.25s, padding 0.25s, background 0.25s",
        }}
      >
        <Link
          to="/"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.5rem",
            textDecoration: "none",
            fontSize: "1.45rem",
            fontWeight: 900,
            letterSpacing: "-0.025em",
            background: "var(--gradient-aqua)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          EduVerse
        </Link>

        {/* Desktop nav with GSAP liquid hover indicator */}
        <div
          ref={linksWrapRef}
          className="nav-links-desktop"
          onMouseLeave={hideLiquidPill}
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            gap: "0.25rem",
            padding: "0.3rem",
            borderRadius: "999px",
            background: "rgba(246, 248, 247, 0.78)",
            border: "1px solid var(--border)",
          }}
        >
          <span
            ref={pillRef}
            aria-hidden="true"
            style={{
              position: "absolute",
              left: 0,
              top: "0.3rem",
              bottom: "0.3rem",
              width: 0,
              borderRadius: "999px",
              background: "linear-gradient(135deg, rgba(15, 118, 110, 0.14) 0%, rgba(45, 212, 191, 0.28) 100%)",
              boxShadow: "inset 0 0 0 1px rgba(15, 118, 110, 0.22)",
              opacity: 0,
              pointerEvents: "none",
              willChange: "transform, width, opacity",
            }}
          />
          {NAV_LINKS.map((item) => {
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                data-active={active ? "true" : "false"}
                onMouseEnter={(e) => moveLiquidPill(e.currentTarget)}
                onFocus={(e) => moveLiquidPill(e.currentTarget)}
                onBlur={hideLiquidPill}
                style={{
                  position: "relative",
                  zIndex: 1,
                  padding: "0.45rem 1.05rem",
                  borderRadius: "999px",
                  color: active ? "var(--primary)" : "var(--text)",
                  textDecoration: "none",
                  fontSize: "0.88rem",
                  fontWeight: active ? 700 : 600,
                  transition: "color 0.2s",
                }}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Desktop auth actions */}
        <div
          className="nav-actions-desktop"
          style={{ display: "flex", gap: "0.65rem", alignItems: "center" }}
        >
          {!user ? (
            <>
              <button
                type="button"
                onClick={openLogin}
                className="saas-btn-outline"
                style={{
                  padding: "0.48rem 1.15rem",
                  fontSize: "0.85rem",
                  fontFamily: "inherit",
                }}
              >
                Login
              </button>

              <button
                ref={registerBtnRef}
                type="button"
                onClick={openRegister}
                className="ev-cta-btn"
                style={{
                  padding: "0.5rem 1.25rem",
                  fontSize: "0.85rem",
                  fontFamily: "inherit",
                  borderRadius: 12,
                }}
              >
                <span className="ev-btn-sheen" aria-hidden="true" />
                <span style={{ position: "relative", zIndex: 1 }}>Register</span>
              </button>
            </>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div ref={profileMenuRef} style={{ position: "relative" }}>
                <button
                  type="button"
                  aria-label="Open profile menu"
                  aria-haspopup="menu"
                  aria-expanded={profileOpen}
                  onClick={() => setProfileOpen((open) => !open)}
                  style={{
                    width: "40px",
                    height: "40px",
                    borderRadius: "50%",
                    border: "2px solid rgba(45, 212, 191, 0.55)",
                    background: "var(--gradient-primary)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "white",
                    fontWeight: "bold",
                    fontSize: "0.95rem",
                    fontFamily: "inherit",
                    cursor: "pointer",
                    overflow: "hidden",
                    padding: 0,
                  }}
                >
                  {user.avatar ? (
                    <img src={fileUrl(user.avatar)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    user.firstname?.charAt(0).toUpperCase()
                  )}
                </button>

                {profileOpen && (
                  <div
                    role="menu"
                    style={{
                      position: "absolute",
                      right: 0,
                      top: "calc(100% + 10px)",
                      minWidth: 230,
                      padding: "0.5rem",
                      borderRadius: 14,
                      border: "1px solid var(--border)",
                      background: "var(--surface)",
                      boxShadow: "var(--shadow-lg)",
                      zIndex: 120,
                    }}
                  >
                    <div style={{ padding: "0.6rem 0.75rem 0.75rem", borderBottom: "1px solid var(--border)", marginBottom: "0.35rem" }}>
                      <div style={{ color: "var(--text)", fontWeight: 700, fontSize: "0.92rem" }}>
                        {[user.firstname, user.lastname].filter(Boolean).join(" ") || "Signed in"}
                      </div>
                      <div style={{ color: "var(--muted)", fontSize: "0.78rem", marginTop: "0.15rem", wordBreak: "break-all" }}>{user.usermail}</div>
                    </div>
                    {menuLinks.map((link) => (
                      <Link
                        key={link.to}
                        to={link.to}
                        role="menuitem"
                        onClick={() => setProfileOpen(false)}
                        style={{ display: "block", padding: "0.6rem 0.75rem", borderRadius: 8, color: "var(--primary)", fontSize: "0.88rem", fontWeight: 600, textDecoration: "none" }}
                      >
                        {link.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="saas-btn-outline"
                style={{
                  padding: "0.45rem 0.95rem",
                  fontSize: "0.84rem",
                  fontFamily: "inherit",
                }}
              >
                Logout
              </button>
            </div>
          )}
        </div>

        {/* Mobile hamburger */}
        <button
          type="button"
          aria-label="Open menu"
          className="hamburger-btn"
          onClick={() => setMobileOpen(true)}
          style={{
            visibility: mobileOpen ? "hidden" : "visible",
            display: "none",
            flexDirection: "column",
            gap: 5,
            cursor: "pointer",
            padding: 6,
            background: "transparent",
            border: "none",
          }}
        >
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              style={{
                width: 22,
                height: 2,
                background: "var(--text)",
                borderRadius: 2,
                display: "block",
              }}
            />
          ))}
        </button>
      </nav>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(255, 255, 255, 0.97)",
            backdropFilter: "blur(16px)",
            zIndex: 130,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "1.1rem",
            padding: "2rem",
          }}
        >
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
            style={{
              position: "absolute",
              top: "0.9rem",
              right: "1rem",
              width: 44,
              height: 44,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "var(--bg)",
              border: "1px solid var(--border)",
              borderRadius: "50%",
              color: "var(--text)",
              fontSize: "1.2rem",
              lineHeight: 1,
              cursor: "pointer",
            }}
          >
            ✕
          </button>

          {NAV_LINKS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              style={{
                color: isActive(item.to) ? "var(--primary)" : "var(--text)",
                fontSize: "1.35rem",
                fontWeight: 700,
                textDecoration: "none",
                padding: "0.4rem 1.2rem",
                borderRadius: 999,
                background: isActive(item.to) ? "var(--primary-soft)" : "transparent",
              }}
            >
              {item.label}
            </Link>
          ))}

          {user && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.6rem", marginTop: "0.5rem" }}>
              {menuLinks.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setMobileOpen(false)}
                  style={{ color: "var(--primary)", fontSize: "1.05rem", fontWeight: 600, textDecoration: "none" }}
                >
                  {link.label}
                </Link>
              ))}
              <button
                type="button"
                onClick={handleLogout}
                className="saas-btn-outline"
                style={{ padding: "0.65rem 2.2rem", fontSize: "0.95rem", marginTop: "0.5rem" }}
              >
                Logout
              </button>
            </div>
          )}

          {!user && (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", width: "100%", maxWidth: 260, marginTop: "0.75rem" }}>
              <button
                type="button"
                onClick={openLogin}
                className="saas-btn-outline"
                style={{ padding: "0.75rem", fontSize: "1rem", fontFamily: "inherit" }}
              >
                Login
              </button>
              <button
                type="button"
                onClick={openRegister}
                className="ev-cta-btn"
                style={{ padding: "0.75rem", fontSize: "1rem", fontFamily: "inherit", borderRadius: 12 }}
              >
                Register
              </button>
            </div>
          )}
        </div>
      )}

      {showAuthModal && (
        <LoginModal
          onClose={() => {
            setShowAuthModal(false);
            setUser(readStoredUser());
          }}
          initialMode={authMode}
        />
      )}
    </>
  );
}
