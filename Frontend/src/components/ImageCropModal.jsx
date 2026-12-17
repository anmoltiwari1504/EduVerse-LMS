import { useEffect, useMemo, useRef, useState } from "react";

const BOX_WIDTH = 300;

export default function ImageCropModal({
  file,
  aspect = 1,
  round = true,
  title = "Adjust image",
  onCancel,
  onConfirm,
}) {
  const boxHeight = Math.round(BOX_WIDTH / aspect);
  const [imgSize, setImgSize] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);

  const imgRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const src = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file]);
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);

  // Base scale so the image always covers the crop frame at zoom = 1
  const baseScale = useMemo(() => {
    if (!imgSize.w || !imgSize.h) return 1;
    return Math.max(BOX_WIDTH / imgSize.w, boxHeight / imgSize.h);
  }, [imgSize, boxHeight]);

  const clampOffset = (x, y, z = zoom) => {
    if (!imgSize.w || !imgSize.h) return { x: 0, y: 0 };
    const dispW = imgSize.w * baseScale * z;
    const dispH = imgSize.h * baseScale * z;
    const maxX = Math.max(0, (dispW - BOX_WIDTH) / 2);
    const maxY = Math.max(0, (dispH - boxHeight) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
    };
  };

  const onPointerDown = (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const onPointerMove = (e) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy));
  };

  const onPointerUp = () => {
    dragRef.current.active = false;
  };

  const handleZoom = (nextZoom) => {
    setZoom(nextZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom));
  };

  const handleApply = () => {
    if (!imgRef.current || !imgSize.w || !imgSize.h || busy) return;
    setBusy(true);

    const outW = aspect === 1 ? 512 : 960;
    const outH = Math.round(outW / aspect);
    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");

    const scale = baseScale * zoom;
    const dispW = imgSize.w * scale;
    const dispH = imgSize.h * scale;
    const imgLeft = (BOX_WIDTH - dispW) / 2 + offset.x;
    const imgTop = (boxHeight - dispH) / 2 + offset.y;

    const sx = Math.max(0, -imgLeft / scale);
    const sy = Math.max(0, -imgTop / scale);
    const sw = Math.min(imgSize.w - sx, BOX_WIDTH / scale);
    const sh = Math.min(imgSize.h - sy, boxHeight / scale);

    ctx.drawImage(imgRef.current, sx, sy, sw, sh, 0, 0, outW, outH);

    canvas.toBlob(
      (blob) => {
        setBusy(false);
        if (!blob) return;
        const baseName = (file?.name || "image").replace(/\.[^.]+$/, "");
        const cropped = new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
        onConfirm(cropped);
      },
      "image/jpeg",
      0.92,
    );
  };

  if (!file) return null;

  const dispW = imgSize.w * baseScale * zoom;
  const dispH = imgSize.h * baseScale * zoom;

  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}
      style={{
        position: "fixed", inset: 0, zIndex: 1200,
        background: "rgba(5,5,12,0.8)", backdropFilter: "blur(10px)",
        display: "grid", placeItems: "center", padding: "1rem",
      }}
    >
      <div
        style={{
          width: "100%", maxWidth: 380, borderRadius: 18,
          background: "#12121f", border: "1px solid rgba(255,255,255,0.12)",
          padding: "1.25rem", color: "#f1f0ff",
          boxShadow: "0 25px 60px rgba(0,0,0,0.6)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.9rem" }}>
          <div style={{ fontWeight: 700, fontSize: "1rem" }}>{title}</div>
          <button
            type="button"
            onClick={onCancel}
            style={{ background: "transparent", border: "none", color: "#8b87a8", cursor: "pointer", fontSize: "1.1rem" }}
          >
            ✕
          </button>
        </div>

        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          style={{
            width: BOX_WIDTH, height: boxHeight, margin: "0 auto",
            position: "relative", overflow: "hidden",
            borderRadius: round ? "50%" : 12,
            border: "2px solid rgba(129,140,248,0.5)",
            background: "#0a0a12",
            cursor: "grab", touchAction: "none", userSelect: "none",
          }}
        >
          <img
            ref={imgRef}
            src={src}
            alt="Crop preview"
            draggable={false}
            onLoad={(e) => {
              setImgSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight });
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            }}
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              width: dispW || "100%",
              height: dispH || "100%",
              maxWidth: "none",
              transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
              pointerEvents: "none",
            }}
          />
        </div>

        <div style={{ marginTop: "1rem", display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: "0.78rem", color: "#8b87a8" }}>Zoom</span>
          <input
            type="range"
            min="1"
            max="3"
            step="0.05"
            value={zoom}
            onChange={(e) => handleZoom(Number(e.target.value))}
            style={{ flex: 1, accentColor: "#818cf8", cursor: "pointer" }}
          />
          <button
            type="button"
            onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }); }}
            style={{
              background: "transparent", border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: 6, color: "#a5b4fc", fontSize: "0.74rem",
              padding: "0.25rem 0.55rem", cursor: "pointer",
            }}
          >
            Reset
          </button>
        </div>

        <div style={{ fontSize: "0.75rem", color: "#8b87a8", textAlign: "center", marginTop: 6 }}>
          Drag image to adjust position
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: "1.1rem" }}>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            style={{
              padding: "0.55rem 1rem", borderRadius: 9,
              border: "1px solid rgba(255,255,255,0.12)",
              background: "transparent", color: "#c4c2d8", cursor: "pointer", fontFamily: "inherit",
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={busy || !imgSize.w}
            style={{
              padding: "0.55rem 1.1rem", borderRadius: 9, border: "none",
              background: "linear-gradient(135deg,#4f46e5,#7c3aed)",
              color: "#fff", fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
            }}
          >
            {busy ? "Saving…" : "Apply & Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
