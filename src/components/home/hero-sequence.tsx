"use client";

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { HeroScene3DLazy } from "@/components/hero3d/hero-scene-lazy";
import { cn } from "@/lib/cn";
import { HeroIntro, type IntroHandle } from "./hero-intro";

/** Chapter k is centered on progress k / (n - 1). It stays fully visible for HOLD, then crossfades over FADE. */
const HOLD = 0.06;
const FADE = 0.13;
const SLIDE = 30; // px a chapter slides while it fades

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * The home hero as a pinned scroll story, driven by plain native scrolling. The sticky stage holds the
 * highway and the story text; the camera position and the chapter fades are continuous functions of the
 * scroll position, so the page can rest anywhere and still look composed. Nothing intercepts the wheel,
 * keys or touch, and there is no snapping, so the page scrolls on freely after the last chapter.
 *
 * One rAF loop, running only while the hero is on screen, damps the scroll position into `progress`; the
 * 3D camera reads that ref every frame and the chapters get their opacity and offset written straight to
 * the DOM. No React state changes while scrolling. Layout is plain CSS: pinned from md up when motion is
 * allowed, otherwise the poster sits behind the first chapter and the others stack below as ordinary blocks.
 */
export function HeroSequence({ chapters }: { chapters: ReactNode[] }) {
  const section = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const poster = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLDivElement | null)[]>([]);
  const intro = useRef<IntroHandle | null>(null);
  const onProgress = useCallback((p: number) => intro.current?.progress(p), []);
  const onReady = useCallback(() => intro.current?.ready(), []);
  const onFail = useCallback(() => intro.current?.fail(), []);

  useEffect(() => {
    const root = section.current;
    if (!root) return;
    const mq = window.matchMedia(
      "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
    );
    const n = chapters.length;
    let raf = 0;
    let last = 0;
    let smooth = 0;
    let applied = -1;
    let onScreen = true;

    const clear = () => {
      progress.current = 0;
      applied = -1;
      smooth = 0;
      if (poster.current) poster.current.style.transform = "";
      for (const el of items.current) if (el) el.style.cssText = "";
    };

    const apply = (p: number) => {
      if (poster.current) {
        // Until the 3D scene is there, dolly the poster toward the vanishing point.
        poster.current.style.transform = `scale(${(1 + 0.5 * p).toFixed(4)})`;
      }
      for (let i = 0; i < n; i++) {
        const el = items.current[i];
        if (!el) continue;
        const d = p - i / (n - 1);
        const w = ease(clamp01(1 - (Math.abs(d) - HOLD) / FADE));
        const y = -Math.sign(d) * SLIDE * (1 - w);
        el.style.opacity = w.toFixed(3);
        el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
        el.style.visibility = w < 0.01 ? "hidden" : "visible";
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const r = root.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const s = span > 0 ? clamp01(-r.top / span) : 0;
      // Light damping: glides, but stays within a few frames of the scroll position.
      smooth += (s - smooth) * (1 - Math.exp(-dt * 8));
      if (Math.abs(s - smooth) < 0.0002) smooth = s;
      progress.current = smooth;
      if (Math.abs(smooth - applied) > 0.00005) {
        applied = smooth;
        apply(smooth);
      }
    };

    const sync = () => {
      const run = mq.matches && onScreen;
      if (run && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      } else if (!run && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (!mq.matches) clear();
    };

    const io = new IntersectionObserver(
      ([e]) => {
        onScreen = e.isIntersecting;
        sync();
      },
      { threshold: 0 },
    );
    io.observe(root);
    mq.addEventListener("change", sync);
    sync();
    return () => {
      io.disconnect();
      mq.removeEventListener("change", sync);
      if (raf) cancelAnimationFrame(raf);
      clear();
    };
  }, [chapters.length]);

  return (
    <>
      {/* Outside the section so it stacks above the nav. Hidden by CSS unless the gate script on <html> says the scene will load. */}
      <HeroIntro handleRef={intro} />
      <section
        ref={section}
        id="hero-sequence"
        aria-labelledby="hero-title"
        className="relative isolate border-b border-line bg-bg md:motion-safe:h-[400vh]"
      >
        <div className="relative md:motion-safe:sticky md:motion-safe:top-0 md:motion-safe:h-dvh md:motion-safe:overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-[min(100svh,52rem)] overflow-hidden md:motion-safe:inset-0 md:motion-safe:h-auto">
            <HeroScene3DLazy
              className="absolute inset-0"
              progress={progress}
              posterRef={poster}
              onProgress={onProgress}
              onReady={onReady}
              onFail={onFail}
            />
            <div
              aria-hidden="true"
              data-hero-scrim
              className="pointer-events-none absolute inset-0 bg-linear-to-b from-bg/95 via-bg/80 via-60% to-bg/0 md:motion-safe:bg-linear-to-r md:motion-safe:from-bg/75 md:motion-safe:via-bg/30 md:motion-safe:via-42% md:motion-safe:to-bg/0 md:motion-safe:dark:from-bg/90 md:motion-safe:dark:via-bg/55"
            />
          </div>
          <div
            data-hero-chapters
            className="relative md:motion-safe:absolute md:motion-safe:inset-0"
          >
            {chapters.map((c, i) => (
              <div
                key={i}
                ref={(el) => {
                  items.current[i] = el;
                }}
                className={cn(
                  "relative flex",
                  i === 0
                    ? "min-h-[min(100svh,52rem)] items-start pb-10 pt-28 md:motion-safe:min-h-0 md:motion-safe:pt-16"
                    : "border-t border-line bg-bg py-16 sm:py-20 md:motion-safe:invisible md:motion-safe:border-0 md:motion-safe:bg-transparent md:motion-safe:py-0 md:motion-safe:opacity-0",
                  "md:motion-safe:absolute md:motion-safe:inset-0 md:motion-safe:items-center",
                )}
              >
                {c}
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
