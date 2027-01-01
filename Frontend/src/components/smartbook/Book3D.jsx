import { useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import gsap from "gsap";

// Geometry is in world units. The spine sits at x = -W/2 and every moving part pivots around it.
const W = 2.0;
const H = 2.8;
const T = 0.34; // thickness of the page block
const COVER = "#3b2a6b";
const SPINE = "#1f1640";
const PAPER = "#f4efe3";
const GOLD = "#d4a24c";
const OPEN_ANGLE = -Math.PI * 0.82;

function Book({ isOpen, pageIndex, lastDir, reduceMotion, onOpen, coverColor = COVER }) {
  const groupRef = useRef(null);
  const coverRef = useRef(null);
  const leafRef = useRef(null);
  const firstFlip = useRef(true);

  // Open / close the front cover.
  useEffect(() => {
    const cover = coverRef.current;
    if (!cover) return undefined;
    const target = isOpen ? OPEN_ANGLE : 0;
    if (reduceMotion) {
      cover.rotation.y = target;
      return undefined;
    }
    const tween = gsap.to(cover.rotation, { y: target, duration: 0.9, ease: "power2.inOut" });
    return () => tween.kill();
  }, [isOpen, reduceMotion]);

  // Turn a page whenever pageIndex changes while the book is open.
  useEffect(() => {
    if (firstFlip.current) {
      firstFlip.current = false;
      return undefined;
    }
    const leaf = leafRef.current;
    if (!leaf || !isOpen) return undefined;
    if (reduceMotion) {
      leaf.visible = true;
      leaf.rotation.y = 0;
      return undefined;
    }
    const forward = lastDir > 0;
    leaf.visible = true;
    const from = forward ? 0 : -Math.PI;
    const to = forward ? -Math.PI : 0;
    leaf.rotation.y = from;
    const tween = gsap.to(leaf.rotation, {
      y: to,
      duration: 0.7,
      ease: "power2.inOut",
      onComplete: () => {
        // a finished forward turn leaves the leaf on the left side, so hide it until the next turn
        leaf.visible = !forward;
      },
    });
    return () => tween.kill();
  }, [pageIndex, isOpen, lastDir, reduceMotion]);

  // Subtle hover lift for the whole book.
  const onOver = () => {
    if (!reduceMotion && groupRef.current) gsap.to(groupRef.current.scale, { x: 1.03, y: 1.03, z: 1.03, duration: 0.3 });
    document.body.style.cursor = isOpen ? "" : "pointer";
  };
  const onOut = () => {
    if (!reduceMotion && groupRef.current) gsap.to(groupRef.current.scale, { x: 1, y: 1, z: 1, duration: 0.3 });
    document.body.style.cursor = "";
  };

  return (
    <group ref={groupRef} position={[0, -0.1, 0]}>
      {/* back cover */}
      <mesh position={[0, 0, -T / 2 - 0.03]} castShadow receiveShadow>
        <boxGeometry args={[W + 0.08, H + 0.08, 0.06]} />
        <meshStandardMaterial color={coverColor} roughness={0.55} metalness={0.05} />
      </mesh>

      {/* page block (cream paper with a visible edge) */}
      <mesh position={[0, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[W - 0.06, H - 0.06, T]} />
        <meshStandardMaterial color={PAPER} roughness={0.9} metalness={0} />
      </mesh>

      {/* spine */}
      <mesh position={[-W / 2 - 0.02, 0, 0]} castShadow>
        <boxGeometry args={[0.1, H + 0.08, T + 0.14]} />
        <meshStandardMaterial color={SPINE} roughness={0.5} />
      </mesh>

      {/* page-turn leaf, hinged at the spine */}
      <group position={[-W / 2, 0, 0]}>
        <mesh ref={leafRef} position={[W / 2, 0, T / 2 + 0.012]} visible={false} castShadow>
          <boxGeometry args={[W - 0.06, H - 0.06, 0.02]} />
          <meshStandardMaterial color={PAPER} roughness={0.9} metalness={0} />
        </mesh>
      </group>

      {/* front cover, hinged at the spine; clicking the closed book opens it */}
      <group
        ref={coverRef}
        position={[-W / 2, 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          if (!isOpen) onOpen();
        }}
        onPointerOver={onOver}
        onPointerOut={onOut}
      >
        <mesh position={[W / 2, 0, T / 2 + 0.03]} castShadow receiveShadow>
          <boxGeometry args={[W + 0.08, H + 0.08, 0.06]} />
          <meshStandardMaterial color={coverColor} roughness={0.5} metalness={0.1} />
        </mesh>
        {/* gold title band */}
        <mesh position={[W / 2, H / 2 - 0.55, T / 2 + 0.067]}>
          <boxGeometry args={[1.2, 0.04, 0.01]} />
          <meshStandardMaterial color={GOLD} roughness={0.3} metalness={0.7} emissive={GOLD} emissiveIntensity={0.15} />
        </mesh>
      </group>

      <ContactShadows position={[0, -H / 2 - 0.25, 0]} opacity={0.5} scale={6} blur={2.6} far={2} />
    </group>
  );
}

export default function Book3D({ isOpen, pageIndex, lastDir, onOpen, coverColor }) {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobile = window.innerWidth < 768;
  const [ready, setReady] = useState(false);

  return (
    <div className="sb-canvas-wrap" aria-hidden="true">
      <Canvas
        camera={{ position: [0, 0.2, 7.2], fov: 35 }}
        dpr={[1, mobile ? 1.5 : 2]}
        gl={{ antialias: true, alpha: true, powerPreference: "default" }}
        shadows
        onCreated={() => setReady(true)}
      >
        <ambientLight intensity={0.75} />
        <directionalLight position={[3, 5, 6]} intensity={1.3} castShadow />
        <pointLight position={[-4, 2, 4]} intensity={18} color="#a78bfa" />
        <Book
          isOpen={isOpen}
          pageIndex={pageIndex}
          lastDir={lastDir}
          reduceMotion={reduceMotion}
          onOpen={onOpen}
          coverColor={coverColor || COVER}
        />
      </Canvas>
      <span className="sb-visually-hidden">{ready ? "3D notebook ready" : "Loading 3D notebook"}</span>
    </div>
  );
}
