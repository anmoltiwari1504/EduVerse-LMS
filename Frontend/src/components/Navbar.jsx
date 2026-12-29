import { useState, useEffect, useRef } from "react";
import gsap from "gsap";
import LoginModal from "../components/LoginModal";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import API from "../services/api";
import { USER_UPDATED_EVENT, fileUrl } from "../utils/session";

// Links shown in the profile menu, by account role.
function getMenuLinks(role) {
  if (role === "student") {
    return [
      { label: "My dashboard", to: "/student" },
      { label: "My profile", to: "/student/profile" },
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
  const navRef = useRef(null);
  const profileMenuRef = useRef(null);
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
    if (!profileOpen) return;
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
    const onScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (visible && navRef.current) {
      gsap.fromTo(
        navRef.current,
        { y: -80, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.7, ease: "power3.out", delay: 0.1 },
      );
    }
  }, [visible]);

  const logoStyle = {
    fontSize: "1.5rem",
    fontWeight: 900,
    background: "var(--gradient-hero)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
    cursor: "pointer",
  };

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
    // Remove auth data
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    // Close dropdown/mobile if needed
    setMobileOpen(false);
    setProfileOpen(false);

    // Redirect to home page
    navigate("/");

    setUser(null);
    toast.info("Log Out Successfully");
  }

  return (
    <>
      <nav
        ref={navRef}
        className="rs-nav glass-navbar"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 100,
          padding: scrolled ? "0.8rem 2rem" : "1.1rem 2rem",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          boxShadow: scrolled ? "var(--shadow-sm)" : "none",
          opacity: 0,
          transition: "box-shadow 0.25s, padding 0.25s",
        }}
      >
        <div style={logoStyle}>EduVerse</div>

        <div
          className="nav-links-desktop"
          style={{ display: "flex", alignItems: "center", gap: "2rem" }}
        >
          {["Home", "Courses"].map((l) => {
            const path = l === "Home" ? "/" : "/courses";

            return (
              <Link
                key={l}
                to={path}
                style={{
                  color: "var(--text)",
                  textDecoration: "none",
                  fontSize: "0.9rem",
                  fontWeight: 600,
                  transition: "color 0.2s",
                }}
                onMouseEnter={(e) => (e.target.style.color = "var(--primary)")}
                onMouseLeave={(e) => (e.target.style.color = "var(--text)")}
              >
                {l}
              </Link>
            );
          })}
        </div>

        {/* <div
            className="nav-actions-desktop"
            style={{ display: "flex", gap: "0.75rem" }}
          >
            <button
              onClick={openLogin}
              style={{
                padding: "0.45rem 1.2rem",
                border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: 8,
                color: "#8b87a8",
                background: "transparent",
                fontFamily: "inherit",
                fontSize: "0.85rem",
                fontWeight: 500,
                cursor: "pointer",
                transition: "all 0.2s",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = "rgba(129,140,248,0.5)";
                e.currentTarget.style.color = "#f1f0ff";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = "rgba(255,255,255,0.12)";
                e.currentTarget.style.color = "#8b87a8";
              }}
            >
              Login
            </button>
            <button
              onClick={openRegister}
              style={{
                padding: "0.45rem 1.2rem",
                border: "none",
                borderRadius: 8,
                background: "linear-gradient(135deg,#4f46e5,#7c3aed)",
                color: "#fff",
                fontFamily: "inherit",
                fontSize: "0.85rem",
                fontWeight: 500,
                cursor: "pointer",
                transition: "opacity 0.2s, transform 0.2s",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.opacity = "0.88";
                e.currentTarget.style.transform = "translateY(-1px)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.opacity = "1";
                e.currentTarget.style.transform = "translateY(0)";
              }}
            >
              Register
            </button>
          </div> */}

        <div
          className="nav-actions-desktop"
          style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}
        >
          {!user ? (
            <>
              <button
                onClick={openLogin}
                style={{
                  padding: "0.45rem 1.2rem",
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  color: "var(--text)",
                  background: "var(--surface)",
                  fontFamily: "inherit",
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Login
              </button>

              <button
                onClick={openRegister}
                style={{
                  padding: "0.45rem 1.2rem",
                  border: "none",
                  borderRadius: 10,
                  background: "var(--primary)",
                  color: "#fff",
                  fontFamily: "inherit",
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Register
              </button>
            </>
          ) : (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <div ref={profileMenuRef} style={{ position: "relative" }}>
                <button
                  type="button"
                  aria-label="Open profile menu"
                  aria-haspopup="menu"
                  aria-expanded={profileOpen}
                  onClick={() => setProfileOpen((open) => !open)}
                  style={{
                    width: "42px",
                    height: "42px",
                    borderRadius: "50%",
                    border: "none",
                    background: "var(--gradient-primary)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "white",
                    fontWeight: "bold",
                    fontSize: "1rem",
                    fontFamily: "inherit",
                    cursor: "pointer",
                  }}
                >
                  {user.avatar ? (
                    <img src={fileUrl(user.avatar)} alt="" style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }} />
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
                      borderRadius: 12,
                      border: "1px solid var(--border)",
                      background: "var(--surface)",
                      boxShadow: "var(--shadow-lg)",
                      zIndex: 120,
                    }}
                  >
                    <div style={{ padding: "0.6rem 0.75rem 0.75rem", borderBottom: "1px solid var(--border)", marginBottom: "0.35rem" }}>
                      <div style={{ color: "var(--text)", fontWeight: 600, fontSize: "0.92rem" }}>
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
                onClick={handleLogout}
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  color: "var(--text)",
                  borderRadius: 10,
                  padding: "8px 14px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Logout
              </button>
            </div>
          )}
        </div>

        <div
          className="hamburger-btn"
          onClick={() => setMobileOpen(true)}
          style={{
            visibility: mobileOpen ? "hidden" : "visible",
            display: "none",
            flexDirection: "column",
            gap: 5,
            cursor: "pointer",
            padding: 4,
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
        </div>
      </nav>

      {mobileOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "var(--surface)",
            zIndex: 99,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "1.5rem",
          }}
        >
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
            style={{
              position: "absolute",
              top: "0.6rem",
              right: "0.6rem",
              width: 44,
              height: 44,
              zIndex: 101,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "transparent",
              border: "none",
              color: "var(--muted)",
              fontSize: "1.5rem",
              lineHeight: 1,
              cursor: "pointer",
            }}
          >
            ✕
          </button>
          {user && menuLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              onClick={() => setMobileOpen(false)}
              style={{ color: "var(--primary)", fontSize: "1.25rem", fontWeight: 600, textDecoration: "none" }}
            >
              {link.label}
            </Link>
          ))}
          {["Home", "Courses"].map((l) => (
            <a
              key={l}
              onClick={() => setMobileOpen(false)}
              href="#"
              style={{
                color: "var(--text)",
                fontSize: "1.5rem",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              {l}
            </a>
          ))}
          <button
            onClick={openLogin}
            style={{
              padding: "0.7rem 2.5rem",
              fontSize: "1rem",
              border: "1px solid var(--border)",
              borderRadius: 10,
              background: "var(--surface)",
              color: "var(--text)",
              fontFamily: "inherit",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Login
          </button>
          <button
            onClick={openRegister}
            style={{
              padding: "0.7rem 2.5rem",
              fontSize: "1rem",
              border: "none",
              borderRadius: 10,
              background: "var(--primary)",
              color: "#fff",
              fontFamily: "inherit",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Register
          </button>
        </div>
      )}

      {showAuthModal && (
        <LoginModal
          onClose={() => {
            setShowAuthModal(false);
            setUser(readStoredUser());
          }}
          initialMode={authMode} // 🔥 KEY PART
        />
      )}
    </>
  );
}
