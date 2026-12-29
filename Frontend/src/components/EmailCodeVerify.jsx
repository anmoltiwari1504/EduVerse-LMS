import { useEffect, useState } from "react";
import { requestEmailCode, verifyEmailCode } from "../services/authService";

const EMAIL_RE = /^\S+@\S+\.\S+$/;

// Sends a 6-digit code to `email` and confirms the address owner has it.
// Calls onVerified(token) on success, and onVerified(null) whenever the address changes or is unverified.
export default function EmailCodeVerify({ email, onVerified }) {
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [cooldown, setCooldown] = useState(0);

  // a different address must be verified again
  useEffect(() => {
    setVerified(false);
    setCodeSent(false);
    setCode("");
    setError("");
    setInfo("");
    onVerified(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const trimmed = (email || "").trim();

  async function sendCode() {
    if (!EMAIL_RE.test(trimmed)) {
      setError("Enter a valid email address first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await requestEmailCode(trimmed);
      setCodeSent(true);
      setInfo(res.message || "Code sent. Check your inbox.");
      setCooldown(60);
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        (err.response?.status >= 500
          ? `Server error (${err.response.status}). Check backend logs.`
          : "Cannot reach the server. Check that the backend is running.");
      setError(msg);
      if (err.response?.status === 429) setCooldown(60);
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await verifyEmailCode(trimmed, code);
      setVerified(true);
      setInfo("");
      onVerified(res.emailVerificationToken);
    } catch (err) {
      setError(err.response?.data?.message || "Verification failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const small = { fontSize: "0.8rem", fontFamily: "inherit" };

  if (verified) {
    return (
      <div role="status" style={{ ...small, color: "#047857", fontWeight: 600, marginBottom: 10 }}>
        ✓ Email verified
      </div>
    );
  }

  return (
    <div style={{ marginBottom: 10 }}>
      {!codeSent ? (
        <button
          type="button"
          onClick={sendCode}
          disabled={busy || !trimmed}
          style={{ ...small, width: "100%", padding: "9px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--primary)", fontWeight: 600, cursor: busy || !trimmed ? "not-allowed" : "pointer", opacity: !trimmed ? 0.5 : 1 }}
        >
          {busy ? "Sending…" : "Send verification code"}
        </button>
      ) : (
        <div style={{ display: "flex", gap: 8 }}>
          <input
            aria-label="6-digit verification code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            placeholder="6-digit code"
            style={{ flex: 1, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, padding: "9px 12px", color: "var(--text)", fontFamily: "inherit", fontSize: "0.9rem", letterSpacing: "0.25em", outline: "none", minWidth: 0 }}
          />
          <button
            type="button"
            onClick={verify}
            disabled={busy || code.length !== 6}
            style={{ ...small, padding: "9px 14px", borderRadius: 10, border: "none", background: "var(--primary)", color: "#fff", fontWeight: 600, cursor: busy ? "not-allowed" : "pointer", opacity: code.length !== 6 ? 0.6 : 1 }}
          >
            {busy ? "Checking…" : "Verify"}
          </button>
        </div>
      )}

      {codeSent && (
        <div style={{ ...small, display: "flex", justifyContent: "space-between", marginTop: 6, color: "var(--muted)" }}>
          <span>{info}</span>
          <button
            type="button"
            onClick={sendCode}
            disabled={busy || cooldown > 0}
            style={{ ...small, background: "none", border: "none", color: cooldown > 0 ? "var(--muted)" : "var(--primary)", fontWeight: 600, cursor: cooldown > 0 ? "default" : "pointer", padding: 0 }}
          >
            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
          </button>
        </div>
      )}

      {error && (
        <div role="alert" style={{ ...small, color: "var(--danger)", marginTop: 6 }}>{error}</div>
      )}
    </div>
  );
}
