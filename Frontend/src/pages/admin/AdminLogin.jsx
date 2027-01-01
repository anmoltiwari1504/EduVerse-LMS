import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import gsap from "gsap";
import { T } from "./ui";
import {
  requestAdminOtp, verifyAdminOtp, adminLogin, checkAdminSession,
} from "../../services/adminAuthService";

const STEPS = ["Email", "Verify", "Password"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

const errMessage = (e) => {
  if (!e.response) return "Can't reach the server. Check your connection and try again.";
  return e.response.data?.message || "Something went wrong. Please try again.";
};

/* ---------- small pieces ---------- */

function Spinner() {
  return (
    <span
      aria-hidden="true"
      style={{ width: 16, height: 16, borderRadius: "50%", border: "2px solid rgba(255,255,255,0.35)", borderTopColor: "#fff", display: "inline-block", animation: "al-spin .7s linear infinite" }}
    />
  );
}

function PrimaryButton({ children, loading, ...rest }) {
  return (
    <button
      className="al-primary"
      disabled={loading || rest.disabled}
      aria-busy={loading}
      style={{
        width: "100%", padding: "0.85rem 1rem", borderRadius: 10, border: "none", fontFamily: "inherit",
        fontSize: "0.95rem", fontWeight: 600, color: "#fff", background: T.grad, cursor: loading ? "wait" : "pointer",
        display: "flex", alignItems: "center", justifyContent: "center", gap: 10, transition: "opacity .2s, transform .2s, box-shadow .2s",
      }}
      {...rest}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

const iconProps = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
const MailIcon = () => (<svg {...iconProps}><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></svg>);
const LockIcon = () => (<svg {...iconProps}><rect x="4" y="10.5" width="16" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></svg>);
const EyeIcon = ({ off }) => (
  <svg {...iconProps}>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />
    {off && <path d="M4 4l16 16" />}
  </svg>
);
const ShieldIcon = () => (<svg {...iconProps} width="16" height="16"><path d="M12 3 5 6v5.5c0 4.2 2.9 7.9 7 9.5 4.1-1.6 7-5.3 7-9.5V6l-7-3Z" /><path d="m9 12 2.2 2.2L15 10.5" /></svg>);

function Field({ id, label, icon, right, ...rest }) {
  return (
    <div>
      <label htmlFor={id} style={{ display: "block", fontSize: "0.8rem", color: T.muted, marginBottom: 7, fontWeight: 500 }}>{label}</label>
      <div style={{ position: "relative" }}>
        <span style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", color: T.muted, display: "flex" }}>{icon}</span>
        <input
          id={id}
          className="al-input"
          style={{
            width: "100%", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 10,
            color: T.text, fontFamily: "inherit", fontSize: "0.95rem", padding: "0.8rem 2.8rem 0.8rem 2.6rem", outline: "none", transition: "border-color .2s, box-shadow .2s",
          }}
          {...rest}
        />
        {right && <span style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)" }}>{right}</span>}
      </div>
    </div>
  );
}

function StepIndicator({ step }) {
  return (
    <ol aria-label="Sign-in progress" className="adm-steps" style={{ listStyle: "none", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "1.6rem", gap: 0 }}>
      {STEPS.map((label, i) => {
        const done = i < step;
        const current = i === step;
        return (
          <li key={label} aria-current={current ? "step" : undefined} style={{ display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, minWidth: 64 }}>
              <span style={{
                width: 28, height: 28, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.78rem", fontWeight: 700,
                color: done || current ? "#fff" : T.muted,
                background: done ? T.grad : current ? "rgba(15, 118, 110,0.25)" : "rgba(255,255,255,0.05)",
                border: `1px solid ${current ? "rgba(129,140,248,0.6)" : done ? "transparent" : "rgba(255,255,255,0.1)"}`,
                boxShadow: current ? "0 0 0 4px rgba(129,140,248,0.12)" : "none", transition: "all .3s",
              }}>
                {done ? "✓" : i + 1}
              </span>
              <span style={{ fontSize: "0.7rem", fontWeight: 500, color: current ? T.accentSoft : T.muted }}>{label}</span>
            </div>
            {i < STEPS.length - 1 && (
              <span style={{ width: 42, height: 2, marginBottom: 20, borderRadius: 2, background: i < step ? T.grad : "rgba(255,255,255,0.08)", transition: "background .3s" }} />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function OtpInput({ digits, setDigits, disabled, hasError }) {
  const refs = useRef([]);
  const focus = (i) => refs.current[Math.max(0, Math.min(5, i))]?.focus();

  // empty + enabled (first view, or after a wrong code): put the cursor in the first box
  useEffect(() => {
    if (!disabled && digits.every((d) => !d)) refs.current[0]?.focus();
  }, [disabled, digits]);

  const fill = (start, text) => {
    const clean = text.replace(/\D/g, "");
    if (!clean) return;
    const next = [...digits];
    for (let k = 0; k < clean.length && start + k < 6; k += 1) next[start + k] = clean[k];
    setDigits(next);
    focus(start + clean.length);
  };

  return (
    <div role="group" aria-label="6-digit verification code" className="adm-otp-row" style={{ display: "flex", gap: 10, justifyContent: "center" }}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          className={`al-otp ${hasError ? "al-otp-err" : ""}`}
          aria-label={`Digit ${i + 1} of 6`}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={6}
          value={d}
          disabled={disabled}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "");
            if (!v) {
              const next = [...digits];
              next[i] = "";
              setDigits(next);
            } else fill(i, v);
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !digits[i] && i > 0) {
              e.preventDefault();
              const next = [...digits];
              next[i - 1] = "";
              setDigits(next);
              focus(i - 1);
            } else if (e.key === "ArrowLeft") focus(i - 1);
            else if (e.key === "ArrowRight") focus(i + 1);
          }}
          onPaste={(e) => {
            e.preventDefault();
            const text = e.clipboardData.getData("text");
            const next = ["", "", "", "", "", ""];
            text.replace(/\D/g, "").slice(0, 6).split("").forEach((c, k) => (next[k] = c));
            setDigits(next);
            focus(text.replace(/\D/g, "").length);
          }}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  );
}

/* ---------- page ---------- */

export default function AdminLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const target = location.state?.from?.pathname?.startsWith("/anmol") ? location.state.from.pathname : "/anmol";

  const [checking, setChecking] = useState(true);
  const [step, setStep] = useState(0); // 0 email | 1 code | 2 password
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [otpToken, setOtpToken] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);
  const [expiresAt, setExpiresAt] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now());

  const panelRef = useRef(null);
  const code = digits.join("");

  // already signed in as admin? skip the form
  useEffect(() => {
    let alive = true;
    checkAdminSession().then((ok) => {
      if (!alive) return;
      if (ok) navigate(target, { replace: true });
      else setChecking(false);
    });
    return () => { alive = false; };
  }, [navigate, target]);

  // 1s clock for the countdowns
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // animate each step in (same gsap feel as the rest of the site)
  useEffect(() => {
    if (!panelRef.current) return;
    gsap.fromTo(panelRef.current, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "power3.out" });
  }, [step, checking]);

  const fail = useCallback((msg) => {
    setError(msg);
    setShake((n) => n + 1);
  }, []);

  const secondsLeft = Math.max(Math.ceil((expiresAt - now) / 1000), 0);
  const resendIn = Math.max(Math.ceil((resendAt - now) / 1000), 0);

  /* ----- step 1: email -> send code ----- */
  const sendCode = async (e) => {
    e?.preventDefault();
    if (loading) return;
    const clean = email.trim().toLowerCase();
    if (!EMAIL_RE.test(clean)) return fail("Enter a valid email address.");

    setLoading(true);
    setError("");
    try {
      const data = await requestAdminOtp(clean);
      setEmail(clean);
      setExpiresAt(Date.now() + (data.expiresInSeconds || 300) * 1000);
      setResendAt(Date.now() + (data.resendAfterSeconds || 60) * 1000);
      setDigits(["", "", "", "", "", ""]);
      setStep(1);
    } catch (err) {
      if (err.response?.status === 429) {
        const wait = Number(err.response.data?.retryAfter);
        // a code was already sent a moment ago: let the user continue with it
        if (wait && err.response.data?.code === "OTP_COOLDOWN") {
          setEmail(clean);
          setResendAt(Date.now() + wait * 1000);
          setExpiresAt((x) => x || Date.now() + 240 * 1000);
          setDigits(["", "", "", "", "", ""]);
          setStep(1);
          setLoading(false);
          return;
        }
      }
      fail(errMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    if (loading || resendIn > 0) return;
    setLoading(true);
    setError("");
    try {
      const data = await requestAdminOtp(email);
      setExpiresAt(Date.now() + (data.expiresInSeconds || 300) * 1000);
      setResendAt(Date.now() + (data.resendAfterSeconds || 60) * 1000);
      setDigits(["", "", "", "", "", ""]);
    } catch (err) {
      fail(errMessage(err));
    } finally {
      setLoading(false);
    }
  };

  /* ----- step 2: verify code ----- */
  const verify = useCallback(async (value) => {
    setLoading(true);
    setError("");
    try {
      const data = await verifyAdminOtp(email, value);
      setOtpToken(data.otpToken);
      setPassword("");
      setStep(2);
    } catch (err) {
      fail(errMessage(err));
      setDigits(["", "", "", "", "", ""]);
    } finally {
      setLoading(false);
    }
  }, [email, fail]);

  // submit automatically as soon as the 6th digit is in
  useEffect(() => {
    if (step === 1 && code.length === 6 && !loading) verify(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, step]);

  /* ----- step 3: password ----- */
  const signIn = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (!password) return fail("Enter your password.");

    setLoading(true);
    setError("");
    try {
      await adminLogin(otpToken, password);
      navigate(target, { replace: true });
    } catch (err) {
      const c = err.response?.data?.code;
      fail(errMessage(err));
      if (c === "OTP_SESSION_INVALID") {
        // verification expired or locked: start again from the beginning
        setStep(0);
        setOtpToken("");
        setPassword("");
      } else {
        setPassword("");
      }
    } finally {
      setLoading(false);
    }
  };

  const startOver = () => {
    setStep(0);
    setError("");
    setDigits(["", "", "", "", "", ""]);
    setOtpToken("");
    setPassword("");
  };

  if (checking) {
    return <div style={{ minHeight: "100vh", background: T.bg }} />;
  }

  const titles = [
    ["Admin sign in", "Enter your administrator email. We'll send a one-time code to the admin mailbox."],
    ["Check your inbox", "Enter the 6-digit verification code we sent to the admin mailbox."],
    ["Enter your password", "Last step. Confirm your password to open the dashboard."],
  ];

  return (
    <div style={{ minHeight: "100vh", background: T.bg, color: T.text, fontFamily: "'DM Sans', sans-serif", position: "relative", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem 1rem" }}>
      <style>{`
        @keyframes al-spin { to { transform: rotate(360deg); } }
        @keyframes al-shake { 10%,90% { transform: translateX(-1px); } 20%,80% { transform: translateX(3px); } 30%,50%,70% { transform: translateX(-5px); } 40%,60% { transform: translateX(5px); } }
        .al-input:focus { border-color: rgba(129,140,248,.7) !important; box-shadow: 0 0 0 3px rgba(129,140,248,.15); }
        .al-input::placeholder { color: ${T.muted}; }
        .al-primary:hover:not(:disabled) { opacity: .92; transform: translateY(-1px); box-shadow: 0 8px 22px rgba(99,102,241,.35); }
        .al-primary:disabled { opacity: .6; }
        .al-link { background: none; border: none; font-family: inherit; font-size: .85rem; color: ${T.accentSoft}; cursor: pointer; padding: 0; }
        .al-link:hover:not(:disabled) { color: #fff; text-decoration: underline; }
        .al-link:disabled { color: ${T.muted}; cursor: default; }
        .al-otp { width: 100%; max-width: 52px; aspect-ratio: 1 / 1.15; text-align: center; font-size: 1.5rem; font-weight: 700; font-family: inherit; color: ${T.text};
          background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.12); border-radius: 12px; outline: none; transition: border-color .2s, box-shadow .2s, background .2s; caret-color: ${T.accent}; }
        .al-otp:focus { border-color: rgba(129,140,248,.8); box-shadow: 0 0 0 3px rgba(129,140,248,.18); background: rgba(15, 118, 110,.08); }
        .al-otp-err { border-color: rgba(239,68,68,.6); }
        .al-otp:disabled { opacity: .6; }
        .al-eye { background: none; border: none; color: ${T.muted}; cursor: pointer; padding: 8px; border-radius: 8px; display: flex; }
        .al-eye:hover { color: ${T.text}; background: rgba(255,255,255,.06); }
        @media (max-width: 420px) { .al-card { padding: 1.5rem 1.1rem !important; } }
      `}</style>

      {/* glow background, same recipe as the site hero */}
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 80% 60% at 50% 0%,rgba(15, 118, 110,0.18) 0%,transparent 60%),radial-gradient(ellipse 40% 40% at 85% 85%,rgba(45, 212, 191,0.12) 0%,transparent 60%)" }} />
      <div aria-hidden="true" style={{ position: "absolute", width: 380, height: 380, top: "-8%", left: "-6%", borderRadius: "50%", background: "rgba(15, 118, 110,0.12)", filter: "blur(80px)", animation: "float 8s ease-in-out infinite" }} />
      <div aria-hidden="true" style={{ position: "absolute", width: 280, height: 280, bottom: "4%", right: "6%", borderRadius: "50%", background: "rgba(192,132,252,0.09)", filter: "blur(80px)", animation: "float 8s ease-in-out infinite", animationDelay: "3s" }} />

      <main style={{ position: "relative", zIndex: 2, width: "100%", maxWidth: 440 }}>
        <div style={{ textAlign: "center", marginBottom: "1.4rem" }}>
          <div style={{ fontSize: "1.9rem", fontWeight: 900, background: T.gradText, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", width: "fit-content", margin: "0 auto" }}>EduVerse</div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, marginTop: 8, padding: "0.3rem 0.85rem", borderRadius: 50, border: "1px solid rgba(129,140,248,0.3)", background: "rgba(15, 118, 110,0.1)", color: T.accentSoft, fontSize: "0.72rem", fontWeight: 500, letterSpacing: "0.1em", textTransform: "uppercase" }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: T.accent, animation: "pulse 2s infinite" }} />
            Admin portal
          </div>
        </div>

        <div className="al-card" style={{ background: "rgba(255,255,255,0.035)", border: `1px solid ${T.border}`, borderRadius: 20, padding: "2rem", backdropFilter: "blur(14px)", boxShadow: "0 30px 60px rgba(0,0,0,0.35)" }}>
          <StepIndicator step={step} />

          <div ref={panelRef}>
            <h1 style={{ fontSize: "1.45rem", fontWeight: 800, textAlign: "center", letterSpacing: "-0.01em" }}>{titles[step][0]}</h1>
            <p style={{ color: T.muted, fontSize: "0.88rem", textAlign: "center", margin: "0.4rem 0 1.5rem", lineHeight: 1.6 }}>{titles[step][1]}</p>

            {error && (
              <div
                key={shake}
                role="alert"
                style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: "1.1rem", padding: "0.7rem 0.9rem", borderRadius: 10, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.35)", color: "#fca5a5", fontSize: "0.85rem", lineHeight: 1.5, animation: "al-shake .45s" }}
              >
                <span aria-hidden="true">⚠</span>
                <span>{error}</span>
              </div>
            )}

            {/* ---- step 1 ---- */}
            {step === 0 && (
              <form onSubmit={sendCode} noValidate style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
                <Field
                  id="admin-email" label="Admin email" type="email" autoFocus autoComplete="username"
                  placeholder="admin@yourcompany.com" value={email} onChange={(e) => setEmail(e.target.value)}
                  icon={<MailIcon />} disabled={loading}
                />
                <PrimaryButton type="submit" loading={loading}>{loading ? "Sending code…" : "Send verification code"}</PrimaryButton>
              </form>
            )}

            {/* ---- step 2 ---- */}
            {step === 1 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
                <div className="adm-break" style={{ textAlign: "center", fontSize: "0.82rem", color: T.muted }}>
                  Requested for <b style={{ color: T.text, fontWeight: 600 }}>{email}</b>
                </div>
                <OtpInput digits={digits} setDigits={setDigits} disabled={loading} hasError={!!error} />
                <div aria-live="polite" style={{ textAlign: "center", fontSize: "0.82rem", color: secondsLeft === 0 ? "#fca5a5" : T.muted }}>
                  {secondsLeft > 0 ? <>Code expires in <b style={{ color: T.text, fontVariantNumeric: "tabular-nums" }}>{mmss(secondsLeft)}</b></> : "This code has expired. Request a new one."}
                </div>
                <PrimaryButton type="button" loading={loading} disabled={code.length < 6 || secondsLeft === 0} onClick={() => verify(code)}>
                  {loading ? "Verifying…" : "Verify code"}
                </PrimaryButton>
                <div className="adm-link-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <button type="button" className="al-link" onClick={startOver} disabled={loading}>← Use a different email</button>
                  <button type="button" className="al-link" onClick={resend} disabled={loading || resendIn > 0}>
                    {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}
                  </button>
                </div>
              </div>
            )}

            {/* ---- step 3 ---- */}
            {step === 2 && (
              <form onSubmit={signIn} noValidate style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
                <div className="adm-break" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontSize: "0.8rem", color: "#86efac", background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.3)", borderRadius: 999, padding: "0.35rem 0.8rem", width: "fit-content", margin: "0 auto" }}>
                  <ShieldIcon /> Email verified · {email}
                </div>
                <Field
                  id="admin-password" label="Password" type={showPw ? "text" : "password"} autoFocus autoComplete="current-password"
                  placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={(e) => setCapsOn(e.getModifierState?.("CapsLock") || false)}
                  icon={<LockIcon />} disabled={loading}
                  right={
                    <button type="button" className="al-eye" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "Hide password" : "Show password"}>
                      <EyeIcon off={showPw} />
                    </button>
                  }
                />
                {capsOn && <div role="status" style={{ fontSize: "0.78rem", color: T.amber, marginTop: -6 }}>Caps Lock is on</div>}
                <PrimaryButton type="submit" loading={loading}>{loading ? "Signing in…" : "Sign in to dashboard"}</PrimaryButton>
                <div style={{ textAlign: "center" }}>
                  <button type="button" className="al-link" onClick={startOver} disabled={loading}>Start over</button>
                </div>
              </form>
            )}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, marginTop: "1.3rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: T.muted, fontSize: "0.76rem", textAlign: "center" }}>
            <LockIcon /> Protected by two-step verification. Sign-in attempts are monitored.
          </div>
          <Link to="/" className="al-link" style={{ textDecoration: "none" }}>← Back to website</Link>
        </div>
      </main>
    </div>
  );
}