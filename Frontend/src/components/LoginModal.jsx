import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useCallback } from "react";
import { registerUser } from "../services/authService";
import { loginUser } from "../services/authService";
import { toast } from "react-toastify";
import EmailCodeVerify from "./EmailCodeVerify";
import GoogleAuthButton from "./GoogleAuthButton";
import { USER_UPDATED_EVENT } from "../utils/session";

function getStrength(pw) {
  if (!pw) return { level: 0, label: "", color: "" };
  if (pw.length < 6) return { level: 1, label: "Too short", color: "#ef4444" };
  if (pw.length < 10 || !/[0-9]/.test(pw))
    return { level: 2, label: "Medium", color: "#f59e0b" };
  return { level: 3, label: "Strong", color: "#22c55e" };
}

export default function LoginModal({ onClose, initialMode }) {
  const [mode, setMode] = useState(initialMode);
  const [registerData, setRegisterData] = useState({
    firstname: "",
    lastname: "",
    usermail: "",
    password: "",
  });
  const [loginData, setLoginData] = useState({
    usermail: "",
    password: "",
  });
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [emailToken, setEmailToken] = useState(null);
  const [registerError, setRegisterError] = useState("");
  const strength = getStrength(password);

  const overlayRef = useRef(null);
  const modalRef = useRef(null);
  const loginRef = useRef(null);
  const registerRef = useRef(null);
  const wrapperRef = useRef(null);
  const isAnimating = useRef(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  // Keep wrapper height synced whenever login/register panel height changes (e.g. EmailCodeVerify expands)
  useEffect(() => {
    const activePanel = mode === "register" ? registerRef.current : loginRef.current;
    if (!activePanel || !wrapperRef.current) return;
    const updateHeight = () => {
      if (!wrapperRef.current) return;
      gsap.to(wrapperRef.current, {
        height: activePanel.offsetHeight,
        duration: 0.25,
        ease: "power2.out",
      });
    };
    updateHeight();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(updateHeight);
    ro.observe(activePanel);
    return () => ro.disconnect();
  }, [mode, emailToken, registerError, confirmPassword, registerData.usermail]);

  const handleRegister = async () => {
    setRegisterError("");
    if (registerData.password !== confirmPassword) {
      setRegisterError("Passwords do not match.");
      return;
    }
    if (!emailToken) {
      setRegisterError("Verify your email address first.");
      return;
    }
    try {
      const payload = {
        firstname: registerData.firstname,
        lastname: registerData.lastname,
        usermail: registerData.usermail,
        password: registerData.password,
        emailVerificationToken: emailToken,
      };

      const data = await registerUser(payload);

      localStorage.setItem("token", data.accessToken);
      localStorage.setItem("user", JSON.stringify(data.visiter));
      window.dispatchEvent(new Event(USER_UPDATED_EVENT));

      handleCloseFunc();
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        (!err.response
          ? "Cannot reach the server. Check that the backend is running on port 1234."
          : "Could not create your account. Try again.");
      setRegisterError(msg);
    }
  };

  const handleRegisterChange = (e) => {
    setRegisterData({
      ...registerData,
      [e.target.name]: e.target.value,
    });
  };

  const handleGoogleSuccess = (data) => {
    if (data?.pendingApproval) {
      toast.info(data.message || "Application submitted for admin approval.");
      handleCloseFunc();
      return;
    }
    localStorage.setItem("token", data.accessToken);
    localStorage.setItem("user", JSON.stringify(data.visiter));
    window.dispatchEvent(new Event(USER_UPDATED_EVENT));
    toast.success(data.message || "Signed in with Google");
    handleCloseFunc();
  };
  const handleEnter = (action) => (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      action();
    }
  }

  const handleLogin = async () => {
    try {
      const data = await loginUser(loginData);
      console.log(data);
      localStorage.setItem("token", data.accessToken);
      localStorage.setItem("user", JSON.stringify(data.visiter));
      window.dispatchEvent(new Event(USER_UPDATED_EVENT));

      toast.success(data.message || "Login Successful");

      handleCloseFunc();
    } catch (err) {
      console.error(err.response?.data || err.message);
      const msg =
        err.response?.data?.message ||
        (!err.response
          ? "Cannot reach the server. Check that the backend is running on port 1234."
          : "Login Failed");
      toast.error(msg);
    }
  };

  const handleLoginChange = (e) => {
    setLoginData({
      ...loginData,
      [e.target.name]: e.target.value,
    });
  };

  const handleCloseFunc = useCallback(
    function handleClose() {
      gsap.to(modalRef.current, {
        scale: 0.85,
        opacity: 0,
        y: 10,
        duration: 0.25,
        ease: "power2.in",
      });
      gsap.to(overlayRef.current, {
        opacity: 0,
        duration: 0.3,
        ease: "power2.in",
        onComplete: onClose,
      });
    },
    [onClose],
  );

  useEffect(() => {
    document.body.style.overflow = "hidden";

    gsap.fromTo(
      overlayRef.current,
      { opacity: 0 },
      { opacity: 1, duration: 0.35, ease: "power2.out" },
    );
    gsap.fromTo(
      modalRef.current,
      { scale: 0, opacity: 0, y: 20 },
      {
        scale: 1,
        opacity: 1,
        y: 0,
        duration: 0.45,
        ease: "back.out(1.6)",
        delay: 0.05,
      },
    );

    // Measure register panel height (it's off-screen but rendered)
    // Temporarily make it visible to measure, then hide again
    if (initialMode === "login") {
      gsap.set(loginRef.current, { x: "0%", opacity: 1 });
      gsap.set(registerRef.current, { x: "100%", opacity: 0 });
    } else {
      gsap.set(loginRef.current, { x: "-100%", opacity: 0 });
      gsap.set(registerRef.current, { x: "0%", opacity: 1 });
    }

    // Use register height as the fixed height for the wrapper
    const registerHeight = registerRef.current.offsetHeight;
    gsap.set(wrapperRef.current, { height: registerHeight });

    const onKey = (e) => {
      if (e.key === "Escape") handleCloseFunc();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [handleCloseFunc]);

  function handleOverlayClick(e) {
    if (e.target === overlayRef.current) handleCloseFunc();
  }

  function handleToggle() {
    if (isAnimating.current) return;
    isAnimating.current = true;

    const isLogin = mode === "login";

    const currentEl = isLogin ? loginRef.current : registerRef.current;
    const nextEl = isLogin ? registerRef.current : loginRef.current;

    const tl = gsap.timeline({
      onComplete: () => {
        setMode(isLogin ? "register" : "login");
        isAnimating.current = false;
      },
    });

    tl.to(currentEl, {
      x: "-100%",
      opacity: 0,
      duration: 0.4,
      ease: "power2.inOut",
    });

    tl.fromTo(
      nextEl,
      { x: "100%", opacity: 0 },
      { x: "0%", opacity: 1, duration: 0.4, ease: "power2.out" },
      0,
    );
  }

  const inp = {
    width: "100%",
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: 10,
    padding: "11px 14px",
    color: "var(--text)",
    fontSize: "0.875rem",
    fontFamily: "inherit",
    marginBottom: 10,
    outline: "none",
  };

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "var(--glass-modal-overlay)",
        backdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
      }}
    >
      <div
        ref={modalRef}
        className="rs-modal lm-modal glass-modal"
        style={{
          width: "100%",
          maxWidth: 420,
          maxHeight: "90vh",
          overflowY: "auto",
          color: "var(--text)",
          borderRadius: 24,
          padding: "clamp(1.5rem, 5vw, 2rem)",
          position: "relative",
        }}
      >
        {/* Close */}
        <button
          onClick={handleCloseFunc}
          aria-label="Close modal"
          style={{
            position: "absolute",
            top: 16,
            right: 18,
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            width: 32,
            height: 32,
            color: "var(--muted)",
            fontSize: "1rem",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            lineHeight: 1,
          }}
        >
          ✕
        </button>

        {/* Wrapper — fixed height = register panel height, never changes */}
        <div
          ref={wrapperRef}
          style={{
            position: "relative",
            overflow: "hidden",
            minHeight: "430px",
          }}
        >
          {/* ── LOGIN PANEL ── */}
          <div
            ref={loginRef}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              zIndex: mode === "login" ? 2 : 1,
            }}
          >
            <div
              style={{
                fontSize: "1.4rem",
                fontWeight: 900,
                background: "var(--gradient-hero)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                marginBottom: 4,
              }}
            >
              EduVerse
            </div>
            <h2
              style={{
                color: "var(--text)",
                fontSize: "1.25rem",
                fontWeight: 700,
                marginBottom: 4,
              }}
            >
              Welcome back
            </h2>
            <p
              style={{
                color: "var(--muted)",
                fontSize: "0.85rem",
                marginBottom: 24,
              }}
            >
              Sign in to continue learning
            </p>

            <input
              name="usermail"
              style={inp}
              type="email"
              placeholder="Email address"
              onFocus={(e) => {
                e.target.style.borderColor = "var(--primary)";
                e.target.style.boxShadow = "0 0 0 3px var(--primary-soft)";
              }}
              onBlur={(e) => {
                e.target.style.borderColor = "var(--border)";
                e.target.style.boxShadow = "none";
              }}
              value={loginData.usermail}
              onKeyDown={handleEnter(handleLogin)}
              onChange={handleLoginChange}
            />
            <input
              name="password"
              style={inp}
              type="password"
              placeholder="Password"
              onFocus={(e) => {
                e.target.style.borderColor = "var(--primary)";
                e.target.style.boxShadow = "0 0 0 3px var(--primary-soft)";
              }}
              onBlur={(e) => {
                e.target.style.borderColor = "var(--border)";
                e.target.style.boxShadow = "none";
              }}
              value={loginData.password}
                onKeyDown={handleEnter(handleLogin)}
              onChange={handleLoginChange}
            />

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                marginBottom: 16,
              }}
            >
              <span
                style={{
                  color: "var(--primary)",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}

                 
              >
                Forgot password?
              </span>
            </div>

            <button
              style={{
                width: "100%",
                padding: "11px",
                borderRadius: 10,
                border: "none",
                background: "var(--primary)",
                color: "#fff",
                fontFamily: "inherit",
                fontSize: "0.9rem",
                fontWeight: 600,
                cursor: "pointer",
                letterSpacing: "0.02em",
              }}
              onClick={handleLogin}
            >
              Log In →
            </button>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                margin: "16px 0",
              }}
            >
              <span
                style={{
                  flex: 1,
                  height: 1,
                  background: "var(--border)",
                }}
              />
              <span style={{ color: "var(--muted)", fontSize: "0.75rem" }}>
                or continue with
              </span>
              <span
                style={{
                  flex: 1,
                  height: 1,
                  background: "var(--border)",
                }}
              />
            </div>

            <GoogleAuthButton label="Continue with Google" onSuccess={handleGoogleSuccess} />

            <p
              style={{
                textAlign: "center",
                marginTop: 18,
                fontSize: "0.82rem",
                color: "var(--muted)",
              }}
            >
              Don't have an account?{" "}
              <span
                onClick={handleToggle}
                style={{ color: "var(--primary)", cursor: "pointer", fontWeight: 600 }}
              >
                Register free
              </span>
            </p>
          </div>

          {/* ── REGISTER PANEL ── */}
          <div
            ref={registerRef}
            style={{
              position: "absolute",
              top: "50%",
              left: 0,
              width: "100%",
              zIndex: mode === "register" ? 2 : 1,
              transform: "translate(0, -50%)",
            }}
          >
            <div
              style={{
                fontSize: "1.4rem",
                fontWeight: 900,
                background: "var(--gradient-hero)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                marginBottom: 4,
              }}
            >
              EduVerse
            </div>
            <h2
              style={{ color: "var(--text)", fontSize: "1.25rem", fontWeight: 700, marginBottom: 12 }}
            >
              Create account
            </h2>

            {/* Name Row */}
            <div
              className="rs-grid-2 lm-name-row"
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
              }}
            >
              <input
                name="firstname"
                type="firstname"
                style={inp}
                placeholder="First name"
                onChange={handleRegisterChange}
              />
              <input
                name="lastname"
                type="lastname"
                style={inp}
                placeholder="Last name"
                onChange={handleRegisterChange}
              />
            </div>

            <input
              name="usermail"
              style={inp}
              type="email"
              placeholder="usermail address"
              value={registerData.usermail}
              onChange={handleRegisterChange}
            />

            <EmailCodeVerify email={registerData.usermail} onVerified={setEmailToken} />

            <input
              name="password"
              style={inp}
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                handleRegisterChange(e);
              }}
            />

            {/* Strength Bar */}
            {password.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <div style={{ display: "flex", gap: 4 }}>
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      style={{
                        flex: 1,
                        height: 3,
                        background:
                          i <= strength.level
                            ? strength.color
                            : "rgba(255,255,255,0.08)",
                      }}
                    />
                  ))}
                </div>
                <span style={{ fontSize: "0.75rem", color: strength.color }}>
                  {strength.label}
                </span>
              </div>
            )}

            <input
              name="confirmPassword"
              style={inp}
              type="password"
              placeholder="Confirm password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            {confirmPassword.length > 0 && confirmPassword !== registerData.password && (
              <div style={{ fontSize: "0.78rem", color: "var(--danger)", marginTop: -4, marginBottom: 10 }}>
                Passwords do not match
              </div>
            )}

            {registerError && (
              <div role="alert" style={{ fontSize: "0.8rem", color: "var(--danger)", marginBottom: 10 }}>
                {registerError}
              </div>
            )}

            <button
              onClick={handleRegister}
              style={{
                width: "100%",
                padding: "11px",
                borderRadius: 10,
                border: "none",
                background: "var(--primary)",
                color: "#fff",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Create Account →
            </button>

            <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "14px 0" }}>
              <span style={{ flex: 1, height: 1, background: "var(--border)" }} />
              <span style={{ color: "var(--muted)", fontSize: "0.75rem" }}>or sign up with</span>
              <span style={{ flex: 1, height: 1, background: "var(--border)" }} />
            </div>
            <GoogleAuthButton label="Sign up with Google" onSuccess={handleGoogleSuccess} />

            <p style={{ textAlign: "center", marginTop: 16, fontSize: "0.82rem", color: "var(--muted)" }}>
              Already have an account?{" "}
              <span
                onClick={handleToggle}
                style={{ color: "var(--primary)", fontWeight: 600, cursor: "pointer" }}
              >
                Sign in
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
