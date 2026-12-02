"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { animate } from "motion/react";

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * A number that counts up once when it enters view. The server HTML holds the final value, so it is
 * correct without JS and under reduced motion, and in automated browsers.
 */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

  useIso(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.webdriver) return;
    if (typeof IntersectionObserver === "undefined") return;
    el.textContent = fmt(0);
    let controls: { stop: () => void } | undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        controls = animate(0, value, {
          duration: 1.1,
          ease: [0.16, 1, 0.3, 1],
          onUpdate: (v) => {
            el.textContent = fmt(v);
          },
          onComplete: () => {
            el.textContent = fmt(value);
          },
        });
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      controls?.stop();
      el.textContent = fmt(value);
    };
  }, [value]);

  return (
    <span ref={ref} className={className} suppressHydrationWarning>
      {fmt(value)}
    </span>
  );
}
