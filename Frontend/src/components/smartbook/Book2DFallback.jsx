// Used when WebGL is unavailable. Same open/close/page behaviour as Book3D, drawn with CSS.
export default function Book2DFallback({ isOpen, onOpen, pageLabel }) {
  return (
    <div className="sb-fallback-wrap">
      {isOpen ? (
        <div className="sb-fallback-open" role="img" aria-label={`Open notebook, ${pageLabel}`}>
          <div className="sb-fallback-page sb-fallback-page--left" />
          <div className="sb-fallback-page sb-fallback-page--right" />
        </div>
      ) : (
        <button type="button" className="sb-fallback-closed" onClick={onOpen} aria-label="Open notebook">
          <span className="sb-fallback-title">SmartBook</span>
        </button>
      )}
    </div>
  );
}
