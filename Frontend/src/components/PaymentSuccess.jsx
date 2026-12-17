import { useEffect } from "react";

const COLORS = ["#818cf8", "#c084fc", "#f472b6", "#22c55e", "#f59e0b", "#38bdf8"];
const PIECES = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i % 12) * 0.08,
  duration: 1.8 + (i % 5) * 0.25,
  size: 6 + (i % 4) * 2,
  color: COLORS[i % COLORS.length],
  round: i % 3 === 0,
}));

// Shown after a successful Razorpay payment (or a test-mode enrollment).
// Plays a checkmark + confetti animation, then calls onContinue.
export default function PaymentSuccess({ title, onContinue, autoContinueMs = 3200, pending = false }) {
  useEffect(() => {
    if (pending) return undefined;
    const t = setTimeout(onContinue, autoContinueMs);
    return () => clearTimeout(t);
  }, [onContinue, autoContinueMs, pending]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Payment successful"
      style={{
        position: "fixed", inset: 0, zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center",
        background: "rgba(10,10,18,0.78)", backdropFilter: "blur(8px)", overflow: "hidden", padding: "1rem",
      }}
    >
      <style>{`
        @keyframes ps-pop { 0% { transform: scale(.7); opacity: 0 } 60% { transform: scale(1.05); opacity: 1 } 100% { transform: scale(1) } }
        @keyframes ps-ring { to { stroke-dashoffset: 0 } }
        @keyframes ps-check { to { stroke-dashoffset: 0 } }
        @keyframes ps-fall { 0% { transform: translateY(-10vh) rotate(0deg); opacity: 1 } 100% { transform: translateY(110vh) rotate(540deg); opacity: 0 } }
        @keyframes ps-fade { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
      `}</style>

      {PIECES.map((p, i) => (
        <span
          key={i}
          style={{
            position: "absolute", top: 0, left: `${p.left}%`, width: p.size, height: p.size * 1.6,
            background: p.color, borderRadius: p.round ? "50%" : 2,
            animation: `ps-fall ${p.duration}s ease-in ${p.delay}s forwards`, opacity: 0,
          }}
        />
      ))}

      <div
        className="pse-card"
        style={{
          position: "relative", width: "min(420px, 100%)", padding: "2.2rem 1.8rem", borderRadius: 24, textAlign: "center",
          background: "rgba(20,20,34,0.96)", border: "1px solid rgba(129,140,248,0.3)", color: "#f1f0ff",
          boxShadow: "0 30px 80px rgba(79,70,229,0.35)", animation: "ps-pop .5s cubic-bezier(.2,.9,.3,1.2) both",
        }}
      >
        <svg width="120" height="120" viewBox="0 0 120 120" style={{ display: "block", margin: "0 auto 1.2rem" }}>
          <defs>
            <linearGradient id="ps-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#4f46e5" />
              <stop offset="100%" stopColor="#7c3aed" />
            </linearGradient>
          </defs>
          <circle
            cx="60" cy="60" r="52" fill="none" stroke="url(#ps-grad)" strokeWidth="6" strokeLinecap="round"
            strokeDasharray="327" strokeDashoffset="327"
            style={{ animation: "ps-ring .7s ease-out forwards", transformOrigin: "center", transform: "rotate(-90deg)" }}
          />
          <circle cx="60" cy="60" r="40" fill="rgba(34,197,94,0.12)" />
          <path
            d="M38 62 L54 78 L84 46" fill="none" stroke="#22c55e" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"
            strokeDasharray="70" strokeDashoffset="70"
            style={{ animation: "ps-check .45s ease-out .6s forwards" }}
          />
        </svg>

        <div style={{ animation: "ps-fade .5s ease-out .9s both" }}>
          <div style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: 6 }}>
            {pending ? "Payment received!" : "Payment successful!"}
          </div>
          <div style={{ color: "#8b87a8", fontSize: "0.95rem", lineHeight: 1.6, marginBottom: "1.5rem" }}>
            {pending ? (
              <>
                Your payment for <span style={{ color: "#a5b4fc", fontWeight: 600 }}>{title}</span> is pending admin verification. You will receive an email once access is granted.
              </>
            ) : (
              <>
                You're now enrolled in <span style={{ color: "#a5b4fc", fontWeight: 600 }}>{title}</span>.
              </>
            )}
          </div>
          <button
            onClick={onContinue}
            style={{
              width: "100%", padding: "0.9rem", borderRadius: 14, border: "none", cursor: "pointer",
              background: "linear-gradient(135deg,#4f46e5,#7c3aed)", color: "#fff", fontWeight: 700, fontSize: "0.98rem",
            }}
          >
            {pending ? "Done" : "Start learning →"}
          </button>
        </div>
      </div>
    </div>
  );
}
