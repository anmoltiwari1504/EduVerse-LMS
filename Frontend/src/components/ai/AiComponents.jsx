import { useState } from "react";

export function AiLoadingState({ label = "Thinking…" }) {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "0.9rem 1.1rem",
        borderRadius: 12,
        background: "var(--surface)",
        border: "1px solid var(--border)",
        color: "var(--muted)",
        fontSize: "0.9rem",
        boxShadow: "var(--shadow-xs)",
      }}
    >
      <span
        style={{
          width: 16,
          height: 16,
          borderRadius: "50%",
          border: "2px solid var(--border)",
          borderTopColor: "var(--primary)",
          animation: "spin 0.8s linear infinite",
          flexShrink: 0,
        }}
      />
      <span>{label}</span>
    </div>
  );
}

export function AiErrorState({ message, onRetry }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        flexWrap: "wrap",
        padding: "0.85rem 1.1rem",
        borderRadius: 12,
        background: "var(--danger-soft)",
        border: "1px solid rgba(239, 68, 68, 0.3)",
        color: "#B91C1C",
        fontSize: "0.88rem",
      }}
    >
      <span>{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          style={{
            padding: "0.35rem 0.8rem",
            borderRadius: 8,
            border: "1px solid rgba(239, 68, 68, 0.35)",
            background: "var(--surface)",
            color: "#B91C1C",
            fontWeight: 600,
            fontSize: "0.8rem",
            cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function AiSourceReferences({ sources = [], onSelect }) {
  if (!sources.length) return null;
  return (
    <div style={{ marginTop: "0.9rem", paddingTop: "0.8rem", borderTop: "1px solid var(--border)" }}>
      <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>
        Sources
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {sources.map((src, idx) => (
          <button
            key={src.id || `${src.documentName || src.lectureName || "src"}-${idx}`}
            type="button"
            onClick={() => onSelect?.(src)}
            disabled={!onSelect}
            style={{
              textAlign: "left",
              padding: "0.45rem 0.75rem",
              borderRadius: 10,
              border: "1px solid var(--border)",
              background: "var(--bg)",
              color: "var(--text)",
              fontSize: "0.8rem",
              cursor: onSelect ? "pointer" : "default",
              fontFamily: "inherit",
            }}
          >
            <div style={{ fontWeight: 600, color: "var(--primary)" }}>
              {src.documentName || src.lectureName || src.courseName || "Course Material"}
            </div>
            {(src.lectureName || src.pageNumber) && (
              <div style={{ fontSize: "0.72rem", color: "var(--muted)", marginTop: 2 }}>
                {[src.lectureName, src.pageNumber ? `p. ${src.pageNumber}` : null].filter(Boolean).join(" · ")}
              </div>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

export function AiUsageBadge({ usage }) {
  if (!usage) return null;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "0.25rem 0.7rem",
        borderRadius: 999,
        background: "var(--primary-soft)",
        border: "1px solid rgba(15, 118, 110, 0.25)",
        color: "var(--primary)",
        fontSize: "0.75rem",
        fontWeight: 600,
      }}
    >
      {typeof usage.dailyRemaining === "number"
        ? `${usage.dailyRemaining}/${usage.dailyRequestLimit} AI requests left today`
        : `${usage.inputTokens || 0} in · ${usage.outputTokens || 0} out tokens`}
    </span>
  );
}

export function AiResponseCard({ title = "EduVerse AI", content, sources = [], usage, onSourceSelect }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!content || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore clipboard error */
    }
  };

  return (
    <div
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 16,
        padding: "1.2rem",
        boxShadow: "var(--shadow-sm)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: "0.75rem", flexWrap: "wrap" }}>
        <div style={{ fontWeight: 700, fontSize: "0.92rem", color: "var(--primary)" }}>{title}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <AiUsageBadge usage={usage} />
          {content && (
            <button
              type="button"
              onClick={handleCopy}
              style={{
                padding: "0.25rem 0.65rem",
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: "var(--bg)",
                color: "var(--muted)",
                fontSize: "0.75rem",
                fontWeight: 600,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              {copied ? "Copied" : "Copy"}
            </button>
          )}
        </div>
      </div>

      <div style={{ color: "var(--text)", fontSize: "0.92rem", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>
        {content}
      </div>

      <AiSourceReferences sources={sources} onSelect={onSourceSelect} />
    </div>
  );
}
