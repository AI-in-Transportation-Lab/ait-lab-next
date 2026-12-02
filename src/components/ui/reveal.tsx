"use client";

import { Children, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

type RevealProps = {
  children: ReactNode;
  /** Seconds to wait, for staggering siblings. */
  delay?: number;
  className?: string;
};

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

/*
 * The observer's root extends far above the viewport (a huge top rootMargin), so an element the user
 * jumps clean past (End key, an anchor link, scroll restoration) still counts as intersecting and is
 * revealed. No scroll listener is needed.
 */
const ROOT_MARGIN = "100000px 0px -8% 0px";

/**
 * Fade and rise 24px on entry, once, 600ms. The content is visible in the server HTML and without JS.
 * After hydration only elements that are below the fold get hidden, then revealed when they scroll in.
 * Elements already on screen, above the viewport, under reduced motion, or in automated browsers stay as they are.
 */
export function Reveal({ children, delay = 0, className }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);

  useIso(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || navigator.webdriver || typeof IntersectionObserver === "undefined") return;
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.92) return;

    el.style.opacity = "0";
    el.style.transform = "translate3d(0, 24px, 0)";
    el.style.willChange = "opacity, transform";
    let done = false;
    const show = () => {
      if (done) return;
      done = true;
      el.style.transition = `opacity 600ms cubic-bezier(0.16,1,0.3,1) ${delay}s, transform 600ms cubic-bezier(0.16,1,0.3,1) ${delay}s`;
      el.style.opacity = "1";
      el.style.transform = "none";
      window.setTimeout(() => {
        el.style.willChange = "";
        el.style.transition = "";
      }, 600 + delay * 1000 + 50);
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            show();
            io.disconnect();
          }
        }
      },
      { rootMargin: ROOT_MARGIN },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (!done) {
        el.style.opacity = "";
        el.style.transform = "";
        el.style.willChange = "";
      }
    };
  }, [delay]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

type RevealStaggerProps = {
  children: ReactNode;
  /** Seconds between children. Default 0.08. */
  step?: number;
  /** Seconds before the first child. */
  delay?: number;
  className?: string;
  /** Class for each child wrapper, for example to keep grid items stretched. */
  itemClassName?: string;
};

/** Reveal each direct child in turn. Wraps every child in a Reveal, so give grids `itemClassName="h-full"`. */
export function RevealStagger({ children, step = 0.08, delay = 0, className, itemClassName }: RevealStaggerProps) {
  return (
    <div className={className}>
      {Children.toArray(children).map((child, i) => (
        <Reveal key={i} delay={delay + Math.min(i, 8) * step} className={itemClassName}>
          {child}
        </Reveal>
      ))}
    </div>
  );
}
