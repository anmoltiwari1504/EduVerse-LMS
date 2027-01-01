import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";

const NOTES_KEY = "eduverse_book_notes";
const QUOTE = "Padai karlo mitra, book dekhne se ghar nahi chalta.";

function readNotes() {
  try {
    return localStorage.getItem(NOTES_KEY) || "";
  } catch {
    return "";
  }
}

function writeNotes(value) {
  try {
    localStorage.setItem(NOTES_KEY, value);
    return true;
  } catch {
    return false;
  }
}

// Opens over the page like the 3D book opening. Notes are kept on this device only.
export default function BookReader({ open, onClose }) {
  const [notes, setNotes] = useState(readNotes);
  const [status, setStatus] = useState("");
  const panelRef = useRef(null);
  const textRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let tween = null;
    if (!reduceMotion && panelRef.current) {
      tween = gsap.from(panelRef.current, {
        rotationY: -80,
        opacity: 0,
        scale: 0.94,
        transformPerspective: 1400,
        transformOrigin: "left center",
        duration: 0.8,
        ease: "power3.out",
      });
    }

    textRef.current?.focus({ preventScroll: true });

    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      tween?.kill();
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleChange = (e) => {
    const value = e.target.value;
    setNotes(value);
    setStatus(writeNotes(value) ? "Saved on this device" : "Could not save on this device");
  };

  return createPortal(
    <div
      className="ev-book-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={panelRef} className="ev-book-panel" role="dialog" aria-modal="true" aria-labelledby="ev-book-title">
        <div className="ev-book-bar">
          <button type="button" className="ev-book-back" onClick={onClose}>← Back</button>
          <h2 id="ev-book-title">Study Book</h2>
          <button type="button" className="ev-book-close" onClick={onClose} aria-label="Close book">×</button>
        </div>

        <div className="ev-book-spread">
          <section className="ev-book-page ev-book-left">
            <p className="ev-book-quote">{QUOTE}</p>
          </section>

          <section className="ev-book-page ev-book-right">
            <label htmlFor="ev-book-notes" className="ev-book-label">Your notes</label>
            <textarea
              id="ev-book-notes"
              ref={textRef}
              value={notes}
              onChange={handleChange}
              placeholder="Yahan kuch likhein..."
            />
            <span className="ev-book-status" aria-live="polite">{status}</span>
          </section>
        </div>
      </div>
    </div>,
    document.body,
  );
}
