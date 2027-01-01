// True when the browser can create a WebGL context. Checked once, without pulling in three.js.
const WEBGL_OK = (() => {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
})();

export function webglAvailable() {
  return WEBGL_OK;
}
