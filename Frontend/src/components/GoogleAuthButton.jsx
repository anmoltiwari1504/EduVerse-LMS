import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { getGoogleConfig, googleAuth } from "../services/authService";

let gsiScriptPromise = null;
function loadGsiScript() {
  if (typeof window === "undefined") return Promise.reject(new Error("No window"));
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Failed to load Google script")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Google script"));
    document.head.appendChild(script);
  });
  return gsiScriptPromise;
}

export default function GoogleAuthButton({ label = "Continue with Google", role, onSuccess }) {
  const btnRef = useRef(null);
  const onSuccessRef = useRef(onSuccess);
  const [clientId, setClientId] = useState(() => import.meta.env.VITE_GOOGLE_CLIENT_ID || "");
  const [sdkReady, setSdkReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);

  useEffect(() => {
    if (clientId) return;
    let alive = true;
    getGoogleConfig()
      .then((res) => {
        if (alive && res?.clientId) setClientId(res.clientId);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [clientId]);

  useEffect(() => {
    if (!clientId || !btnRef.current) return;
    let cancelled = false;

    loadGsiScript()
      .then(() => {
        if (cancelled || !btnRef.current || !window.google?.accounts?.id) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            if (!response?.credential) return;
            setBusy(true);
            try {
              const data = await googleAuth(response.credential, role);
              onSuccessRef.current?.(data);
            } catch (err) {
              toast.error(err.response?.data?.message || "Google sign-in failed");
            } finally {
              setBusy(false);
            }
          },
        });
        btnRef.current.innerHTML = "";
        window.google.accounts.id.renderButton(btnRef.current, {
          theme: "filled_black",
          size: "large",
          shape: "rectangular",
          text: "continue_with",
          width: Math.min(btnRef.current.offsetWidth || 320, 400),
        });
        setSdkReady(true);
      })
      .catch(() => {
        if (!cancelled) setSdkReady(false);
      });

    return () => { cancelled = true; };
  }, [clientId, role]);

  if (clientId) {
    return (
      <div style={{ width: "100%", opacity: busy ? 0.6 : 1, pointerEvents: busy ? "none" : "auto" }}>
        <div ref={btnRef} style={{ display: "flex", justifyContent: "center", minHeight: 40 }} />
        {!sdkReady && (
          <div style={{ textAlign: "center", fontSize: "0.8rem", color: "#8b87a8", padding: "8px 0" }}>
            Loading Google Sign-In…
          </div>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => toast.info("Set GOOGLE_CLIENT_ID in Backend .env (or VITE_GOOGLE_CLIENT_ID in Frontend .env) to enable Google Sign-In.")}
      style={{
        width: "100%",
        padding: "10px",
        borderRadius: 10,
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.08)",
        color: "#8b87a8",
        fontFamily: "inherit",
        fontSize: "0.85rem",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
      }}
    >
      <span
        style={{
          width: 16,
          height: 16,
          borderRadius: "50%",
          background: "linear-gradient(135deg,#4285f4,#ea4335,#fbbc04,#34a853)",
          flexShrink: 0,
          display: "inline-block",
        }}
      />
      {label}
    </button>
  );
}
