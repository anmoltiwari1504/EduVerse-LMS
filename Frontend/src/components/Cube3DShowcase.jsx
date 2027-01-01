import { useEffect, useRef } from "react";
import * as THREE from "three";

const FACES = [
  { label: "Web Development", color: "#0F766E" },
  { label: "React", color: "#0EA5E9" },
  { label: "DSA", color: "#14B8A6" },
  { label: "AI / ML", color: "#2DD4BF" },
  { label: "AWS Cloud", color: "#F59E0B" },
  { label: "UI / UX", color: "#EC4899" },
];

function faceTexture({ label, color }) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, color);
  g.addColorStop(1, "#0F172A");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 16;
  ctx.strokeRect(24, 24, 464, 464);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 60px Inter, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function Cube3DShowcase() {
  const mountRef = useRef(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.z = 5.2;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.cssText = "width:100%;height:100%;display:block;cursor:grab;touch-action:none";
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const key = new THREE.DirectionalLight(0xffffff, 1.2);
    key.position.set(3, 4, 5);
    scene.add(key);

    // One material per face, each with its own label texture
    const textures = FACES.map(faceTexture);
    const materials = textures.map((map) => new THREE.MeshStandardMaterial({ map, roughness: 0.4, metalness: 0.1 }));
    const cube = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 2.2), materials);
    const group = new THREE.Group();
    group.add(cube);
    scene.add(group);

    // Glowing outline ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.02, 8, 120),
      new THREE.MeshBasicMaterial({ color: 0xc7d2fe, transparent: true, opacity: 0.6 })
    );
    ring.rotation.x = Math.PI / 2;
    scene.add(ring);

    // Drag-to-rotate with inertia
    const state = { dragging: false, lastX: 0, lastY: 0, vx: 0, vy: 0, rx: 0.3, ry: 0.5 };
    if (!reduceMotion) { state.vx = 0.004; }

    const onDown = (e) => {
      state.dragging = true;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      renderer.domElement.style.cursor = "grabbing";
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onMove = (e) => {
      if (!state.dragging) return;
      const dx = (e.clientX - state.lastX) * 0.01;
      const dy = (e.clientY - state.lastY) * 0.01;
      state.vy = dx;
      state.vx = dy;
      state.ry += dx;
      state.rx += dy;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
    };
    const onUp = (e) => {
      state.dragging = false;
      renderer.domElement.style.cursor = "grab";
      renderer.domElement.releasePointerCapture?.(e.pointerId);
    };
    const el = renderer.domElement;
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointerleave", onUp);

    const resize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    let frame;
    const animate = () => {
      if (!state.dragging) {
        state.ry += state.vy;
        state.rx += state.vx;
        // friction back to a gentle idle spin
        state.vy += (0.004 - state.vy) * 0.02;
        state.vx *= 0.95;
      }
      group.rotation.set(state.rx, state.ry, 0);
      ring.rotation.z += 0.003;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    };
    if (reduceMotion) {
      group.rotation.set(state.rx, state.ry, 0);
      renderer.render(scene, camera);
    } else {
      animate();
    }

    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointerleave", onUp);
      ro.disconnect();
      cube.geometry.dispose();
      ring.geometry.dispose();
      ring.material.dispose();
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
      el.remove();
    };
  }, []);

  return (
    <section style={{ padding: "5rem 1.5rem", background: "var(--bg)", textAlign: "center" }}>
      <h2 style={{ fontSize: "clamp(1.6rem,4vw,2.4rem)", fontWeight: 800, color: "var(--text)", marginBottom: "0.5rem" }}>
        Explore Every Path in 3D
      </h2>
      <p style={{ color: "var(--muted)", marginBottom: "2rem" }}>Drag the cube to spin it.</p>
      <div ref={mountRef} style={{ width: "100%", maxWidth: 420, height: 420, margin: "0 auto" }} />
    </section>
  );
}
