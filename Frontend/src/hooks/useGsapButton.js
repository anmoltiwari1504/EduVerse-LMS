import { useEffect, useRef } from "react";
import gsap from "gsap";

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Reusable GSAP liquid hover hook for CTA buttons.
 * Adds smooth elevation, subtle scale, soft shadow expansion, and liquid sheen sweep.
 * Respects prefers-reduced-motion and cleans up listeners/tweens on unmount.
 */
export function useGsapButton({ scale = 1.03, y = -2 } = {}) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return undefined;

    const sheen = el.querySelector(".ev-btn-sheen");
    const icon = el.querySelector(".ev-btn-icon");

    const onEnter = () => {
      gsap.to(el, {
        y,
        scale,
        duration: 0.26,
        ease: "power2.out",
        overwrite: "auto",
      });
      if (sheen) {
        gsap.fromTo(
          sheen,
          { xPercent: -115 },
          { xPercent: 115, duration: 0.65, ease: "power2.out", overwrite: "auto" }
        );
      }
      if (icon) {
        gsap.to(icon, { x: 4, duration: 0.22, ease: "power2.out", overwrite: "auto" });
      }
    };

    const onLeave = () => {
      gsap.to(el, {
        y: 0,
        scale: 1,
        duration: 0.3,
        ease: "power3.out",
        overwrite: "auto",
      });
      if (icon) {
        gsap.to(icon, { x: 0, duration: 0.24, ease: "power2.out", overwrite: "auto" });
      }
    };

    const onDown = () => {
      gsap.to(el, { scale: 0.98, y: 0, duration: 0.1, ease: "power1.out", overwrite: "auto" });
    };

    const onUp = () => {
      gsap.to(el, { scale, y, duration: 0.18, ease: "power2.out", overwrite: "auto" });
    };

    el.addEventListener("pointerenter", onEnter);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("focus", onEnter);
    el.addEventListener("blur", onLeave);

    return () => {
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("focus", onEnter);
      el.removeEventListener("blur", onLeave);
      gsap.killTweensOf(el);
      if (sheen) gsap.killTweensOf(sheen);
      if (icon) gsap.killTweensOf(icon);
    };
  }, [scale, y]);

  return ref;
}
