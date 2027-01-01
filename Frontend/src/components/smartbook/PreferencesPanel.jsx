import { useEffect, useState } from "react";
import { getPreferences, updatePreferences } from "../../services/smartbookService";

const errMsg = (e, fallback) => e?.response?.data?.message || fallback;

// Editor appearance. Saved to the account; applied to the page editor through CSS variables.
export default function PreferencesPanel({ onChange }) {
  const [prefs, setPrefs] = useState(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    getPreferences()
      .then((r) => setPrefs(r.preferences))
      .catch((e) => setError(errMsg(e, "Could not load preferences.")));
  }, []);

  if (!prefs) return error ? <p role="alert" className="sb-banner sb-banner--warn">{error}</p> : <p className="sb-muted">Loading…</p>;

  const set = (key) => (e) => setPrefs({ ...prefs, [key]: key === "fontSize" ? Number(e.target.value) : e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setStatus("Saving…");
    setError("");
    try {
      const r = await updatePreferences({
        fontFamily: prefs.fontFamily,
        fontSize: prefs.fontSize,
        pageBackground: prefs.pageBackground,
        textColor: prefs.textColor,
        highlightColor: prefs.highlightColor,
      });
      setPrefs(r.preferences);
      onChange?.(r.preferences);
      setStatus("Preferences saved");
    } catch (err) {
      setError(errMsg(err, "Could not save preferences."));
      setStatus("");
    }
  };

  const previewStyle = {
    background: prefs.pageBackground === "white" ? "#ffffff" : prefs.pageBackground === "midnight" ? "#1e1b3a" : "#fbf7ee",
    color: prefs.textColor,
    fontFamily: prefs.fontFamily === "serif" ? "Georgia, serif" : prefs.fontFamily === "mono" ? "ui-monospace, monospace" : "system-ui, sans-serif",
    fontSize: `${prefs.fontSize}px`,
  };

  return (
    <form className="sb-card sb-form" onSubmit={save} aria-label="Editor preferences">
      <h3 className="sb-subtitle">Editor appearance</h3>
      {error && <p role="alert" className="sb-banner sb-banner--warn">{error}</p>}
      <div className="sb-form-row">
        <label>Font
          <select value={prefs.fontFamily} onChange={set("fontFamily")}>
            <option value="sans">Sans-serif</option>
            <option value="serif">Serif</option>
            <option value="mono">Monospace</option>
          </select>
        </label>
        <label>Font size
          <select value={prefs.fontSize} onChange={set("fontSize")}>
            {[14, 16, 18, 20].map((n) => <option key={n} value={n}>{n}px</option>)}
          </select>
        </label>
        <label>Page background
          <select value={prefs.pageBackground} onChange={set("pageBackground")}>
            <option value="cream">Cream</option>
            <option value="white">White</option>
            <option value="midnight">Midnight</option>
          </select>
        </label>
      </div>
      <div className="sb-form-row">
        <label>Text color
          <input type="color" value={prefs.textColor} onChange={set("textColor")} />
        </label>
        <label>Highlight color
          <input type="color" value={prefs.highlightColor} onChange={set("highlightColor")} />
        </label>
      </div>
      <div className="sb-preview" style={previewStyle} aria-label="Preview">The quick brown fox jumps over the lazy dog.</div>
      <div className="sb-banner-actions">
        <button type="submit">Save preferences</button>
        <span className="sb-muted" aria-live="polite">{status}</span>
      </div>
    </form>
  );
}
