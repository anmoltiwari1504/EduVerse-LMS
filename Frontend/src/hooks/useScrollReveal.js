import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export function useScrollReveal(options = {}) {
  const ref = useRef(null);

  const { y = 40, x = 0, duration = 0.7, delay = 0, ease = "power3.out", start = "top 88%" } = options;

  useEffect(() => {
    if (!ref.current) return;
    const ctx = gsap.context(() => {
      gsap.from(ref.current, {
        y,
        x,
        opacity: 0,
        duration,
        delay,
        ease,
        scrollTrigger: {
          trigger: ref.current,
          start,
          toggleActions: "play none none none",
        },
      });
    });
    return () => ctx.revert();
  }, [y, x, duration, delay, ease, start]);

  return ref;
}

export function useStaggerReveal(selector, options = {}) {
  const containerRef = useRef(null);

  const { y = 40, duration = 0.6, stagger = 0.12, ease = "power3.out", start = "top 85%" } = options;

  useEffect(() => {
    if (!containerRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(selector, {
        y,
        opacity: 0,
        duration,
        stagger,
        ease,
        scrollTrigger: {
          trigger: containerRef.current,
          start,
          toggleActions: "play none none none",
        },
      });
    }, containerRef);
    return () => ctx.revert();
  }, [selector, y, duration, stagger, ease, start]);

  return containerRef;
}
