import { useEffect, useRef } from "react";
import * as THREE from "three";
import gsap from "gsap";

// WebGL check runs once. Without WebGL the caller's `fallback` is rendered instead.
const WEBGL_SUPPORTED = (() => {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
})();

const C = {
  indigo: 0x6366f1,
  violet: 0x8b5cf6,
  lilac: 0xc4b5fd,
  deep: 0x1e1b4b,
  ink: 0x0f0c29,
  paper: 0xf5f3ff,
  cover: 0x4338ca,
  gold: 0xfbbf24,
  orange: 0xf97316,
  blue: 0x1d4ed8,
  sky: 0x38bdf8,
};

const std = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.35, ...extra });

const glow = (color, intensity = 1.6) =>
  new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.3, metalness: 0.2 });

const mesh = (geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.rotation.set(...rot);
  return m;
};

function podium(group, y, radius) {
  group.add(mesh(new THREE.CylinderGeometry(radius, radius + 0.25, 0.5, 72), std(C.ink, { roughness: 0.25, metalness: 0.7 }), [0, y, 0]));
  group.add(mesh(new THREE.TorusGeometry(radius + 0.05, 0.035, 16, 160), glow(C.violet, 2.2), [0, y + 0.27, 0], [Math.PI / 2, 0, 0]));
}

function openBook(group, y) {
  const book = new THREE.Group();
  book.position.set(0, y, 0);
  [-1, 1].forEach((s) => {
    const half = new THREE.Group();
    half.position.set(s * 0.55, 0, 0);
    half.rotation.z = -s * 0.22;
    half.add(mesh(new THREE.BoxGeometry(1.3, 0.07, 1.25), std(C.cover, { roughness: 0.5 })));
    half.add(mesh(new THREE.BoxGeometry(1.2, 0.09, 1.1), std(C.paper, { roughness: 0.8, metalness: 0 }), [0, 0.06, 0]));
    book.add(half);
  });
  group.add(book);
  return book;
}

function gradCap(group, y, scale = 1) {
  const cap = new THREE.Group();
  cap.position.set(0, y, 0);
  cap.scale.setScalar(scale);
  cap.add(mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.08, 4), std(C.ink, { roughness: 0.6 }), [0, 0.1, 0], [0, Math.PI / 4, 0]));
  cap.add(mesh(new THREE.CylinderGeometry(0.5, 0.62, 0.4, 32), std(C.ink, { roughness: 0.6 }), [0, -0.12, 0]));
  cap.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 8), glow(C.gold, 1), [0.85, -0.2, 0]));
  cap.add(mesh(new THREE.SphereGeometry(0.07, 16, 16), glow(C.gold, 1.2), [0.85, -0.62, 0]));
  group.add(cap);
  return cap;
}

function crystal(group, radius, color, size = 0.22) {
  const m = mesh(new THREE.IcosahedronGeometry(size, 0), std(color, { emissive: color, emissiveIntensity: 0.8, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.9 }));
  m.userData = { radius, angle: Math.random() * Math.PI * 2, speed: 0.25 + Math.random() * 0.25, y: (Math.random() - 0.5) * 1.2 };
  group.add(m);
  return m;
}

function orbit(obj, t) {
  const { radius, angle, speed, y } = obj.userData;
  const a = angle + t * speed;
  obj.position.set(Math.cos(a) * radius, y + Math.sin(t * 0.9 + angle) * 0.12, Math.sin(a) * radius);
  obj.rotation.x = t * 0.7;
  obj.rotation.y = t * 0.5;
}

function dust(group, count = 160, radius = 5) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = radius * Math.cbrt(Math.random());
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.cos(ph);
    pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: C.lilac, size: 0.03, transparent: true, opacity: 0.8, depthWrite: false }));
  group.add(pts);
  return pts;
}

// Each builder fills the group and returns an animate(t) function.
const BUILDERS = {
  hero(group) {
    podium(group, -1.6, 2.4);
    const book = openBook(group, -1.0);
    book.scale.setScalar(1.25);
    const pickables = [];
    book.traverse((o) => {
      if (o.isMesh) pickables.push(o);
    });
    group.userData.pickables = pickables;
    const cap = gradCap(group, 1.6);
    const ring = mesh(new THREE.TorusGeometry(2.4, 0.03, 16, 160), glow(C.indigo, 2), [0, 0.3, 0], [Math.PI / 2.4, 0, 0]);
    group.add(ring);
    const orbiters = [crystal(group, 2.4, C.violet), crystal(group, 2.4, C.sky, 0.18), crystal(group, 2.4, C.indigo, 0.2)];
    const d = dust(group);
    return (t) => {
      book.position.y = -1.0 + Math.sin(t * 1.1) * 0.06;
      cap.position.y = 1.6 + Math.sin(t * 0.9) * 0.1;
      cap.rotation.y = Math.sin(t * 0.4) * 0.25;
      ring.rotation.z = t * 0.15;
      orbiters.forEach((o) => orbit(o, t));
      d.rotation.y = t * 0.03;
    };
  },

  books(group) {
    podium(group, -1.7, 2.1);
    const stack = new THREE.Group();
    stack.position.y = -1.45;
    group.add(stack);
    let y = 0;
    [[1.8, 0.26, 1.25, C.cover, 0.1], [1.6, 0.22, 1.1, C.orange, -0.2], [1.7, 0.28, 1.2, C.blue, 0.15]].forEach(([w, h, d, color, rot]) => {
      stack.add(mesh(new THREE.BoxGeometry(w, h, d), std(color, { roughness: 0.5 }), [0, y + h / 2, 0], [0, rot, 0]));
      y += h;
    });
    const cap = gradCap(group, -1.45 + y + 0.35, 0.6);
    const cubes = [crystal(group, 2.3, C.violet, 0.2), crystal(group, 2.3, C.gold, 0.16)];
    const d = dust(group, 120, 4.5);
    return (t) => {
      stack.rotation.y = Math.sin(t * 0.35) * 0.2;
      cap.rotation.y = t * 0.5;
      cubes.forEach((o) => orbit(o, t));
      d.rotation.y = t * 0.02;
    };
  },

  orbit(group) {
    const planet = mesh(new THREE.SphereGeometry(0.95, 48, 48), std(C.indigo, { roughness: 0.55, metalness: 0.2, emissive: C.deep, emissiveIntensity: 0.6 }));
    group.add(planet);
    group.add(mesh(new THREE.SphereGeometry(1.08, 32, 32), new THREE.MeshBasicMaterial({ color: C.lilac, transparent: true, opacity: 0.12, side: THREE.BackSide })));
    const ring = mesh(new THREE.TorusGeometry(1.7, 0.05, 16, 160), glow(C.gold, 1.2), [0, 0, 0], [1.2, 0.2, 0]);
    group.add(ring);
    const moons = [crystal(group, 1.7, C.sky, 0.14), crystal(group, 1.7, C.violet, 0.12)];
    const d = dust(group, 100, 3.5);
    return (t) => {
      planet.rotation.y = t * 0.2;
      ring.rotation.z = t * 0.1;
      moons.forEach((o) => orbit(o, t));
      d.rotation.y = t * 0.03;
    };
  },

  assistant(group) {
    const core = mesh(new THREE.IcosahedronGeometry(0.9, 1), std(C.violet, { emissive: C.violet, emissiveIntensity: 0.7, roughness: 0.25, metalness: 0.5 }));
    group.add(core);
    const wire = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1.05, 1)), new THREE.LineBasicMaterial({ color: C.lilac, transparent: true, opacity: 0.45 }));
    group.add(wire);
    const r1 = mesh(new THREE.TorusGeometry(1.45, 0.02, 12, 160), glow(C.indigo, 2), [0, 0, 0], [Math.PI / 2.5, 0, 0]);
    const r2 = mesh(new THREE.TorusGeometry(1.75, 0.02, 12, 160), glow(C.sky, 2), [0, 0, 0], [0.4, Math.PI / 3, 0]);
    group.add(r1, r2);
    const cubes = [crystal(group, 2.0, C.gold, 0.15), crystal(group, 2.0, C.lilac, 0.15), crystal(group, 1.5, C.sky, 0.12)];
    const d = dust(group, 90, 3.2);
    return (t) => {
      core.rotation.y = t * 0.4;
      core.rotation.x = t * 0.2;
      wire.rotation.copy(core.rotation);
      r1.rotation.z = t * 0.3;
      r2.rotation.y = t * 0.25;
      cubes.forEach((o) => orbit(o, t));
      d.rotation.y = t * 0.02;
    };
  },

  screen(group) {
    const body = mesh(new THREE.BoxGeometry(2.6, 1.6, 0.08), std(C.deep, { roughness: 0.3, metalness: 0.4 }));
    const face = mesh(new THREE.PlaneGeometry(2.4, 1.4), glow(C.indigo, 0.5), [0, 0, 0.05]);
    const play = mesh(new THREE.ConeGeometry(0.26, 0.5, 3), glow(C.lilac, 1.6), [0.06, 0, 0.1], [0, 0, -Math.PI / 2]);
    const screenGroup = new THREE.Group();
    screenGroup.add(body, face, play);
    group.add(screenGroup);
    const orbiters = [crystal(group, 2.1, C.violet, 0.16), crystal(group, 2.1, C.gold, 0.14)];
    const d = dust(group, 90, 3.5);
    return (t) => {
      screenGroup.position.y = Math.sin(t * 0.9) * 0.08;
      screenGroup.rotation.y = Math.sin(t * 0.4) * 0.12;
      orbiters.forEach((o) => orbit(o, t));
      d.rotation.y = t * 0.02;
    };
  },
};

export default function KnowledgeScene({ variant = "hero", aspect = 1, fallback = null, className = "", onPick }) {
  const hostRef = useRef(null);
  const pickRef = useRef(onPick);

  useEffect(() => {
    pickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !WEBGL_SUPPORTED) return undefined;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(0, 0.6, 6.9);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return undefined;
    }
    const mobile = window.innerWidth < 768;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 2));
    renderer.domElement.className = "ev-scene-canvas";
    host.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(4, 6, 6);
    const fill = new THREE.PointLight(C.violet, 30, 20);
    fill.position.set(-4, 2, 4);
    const rim = new THREE.PointLight(C.indigo, 25, 20);
    rim.position.set(4, -1, -3);
    scene.add(key, fill, rim);

    const group = new THREE.Group();
    scene.add(group);
    const build = BUILDERS[variant] || BUILDERS.hero;
    const animate = build(group);

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const hitsPickable = (e) => {
      const pickables = group.userData.pickables;
      if (!pickables?.length) return false;
      const r = host.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      return raycaster.intersectObjects(pickables, false).length > 0;
    };
    const onMove = (e) => {
      const r = host.getBoundingClientRect();
      pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
      host.style.cursor = hitsPickable(e) ? "pointer" : "";
    };
    const onClick = (e) => {
      if (hitsPickable(e)) pickRef.current?.();
    };
    const onLeave = () => {
      pointer.tx = 0;
      pointer.ty = 0;
    };
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("click", onClick);

    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (reduceMotion) renderer.render(scene, camera);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    let visible = true;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(host);

    let raf = 0;
    const timer = new THREE.Timer();
    const frame = () => {
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      timer.update();
      const t = timer.getElapsed();
      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;
      group.rotation.y = pointer.x * 0.35 + Math.sin(t * 0.25) * 0.12;
      group.rotation.x = pointer.y * 0.15;
      animate(t);
      renderer.render(scene, camera);
    };

    let entrance = null;
    if (!reduceMotion) {
      entrance = gsap.from(group.scale, { x: 0.85, y: 0.85, z: 0.85, duration: 1.2, ease: "power3.out" });
      raf = requestAnimationFrame(frame);
    }

    return () => {
      cancelAnimationFrame(raf);
      timer.dispose();
      ro.disconnect();
      io.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("click", onClick);
      entrance?.kill();
      group.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [variant]);

  if (!WEBGL_SUPPORTED) return fallback;

  return (
    <div
      ref={hostRef}
      className={`ev-scene ${className}`.trim()}
      style={{ aspectRatio: `${aspect}` }}
      aria-hidden="true"
    />
  );
}
