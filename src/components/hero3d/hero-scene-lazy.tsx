"use client";

import dynamic from "next/dynamic";
import { softwareRenderer } from "./gpu";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
  type RefObject,
} from "react";
import { preload } from "react-dom";

const HeroScene3D = dynamic(() => import("./hero-scene-3d"), { ssr: false });

/** The server does not know the theme, so both posters are in the HTML and the theme class picks one. */
const TRAIL_CSS =
  "@keyframes h3d-run{0%{stroke-dashoffset:0;opacity:0}8%{opacity:.9}88%{opacity:.9}100%{stroke-dashoffset:-96;opacity:0}}" +
  "@keyframes h3d-sign-on{from{opacity:0}to{opacity:1}}" +
  ".h3d-trails path{fill:none;stroke-width:3;stroke-linecap:round;vector-effect:non-scaling-stroke;stroke-dasharray:4 96;stroke-dashoffset:0;opacity:0;animation:h3d-run 3s cubic-bezier(.4,0,.8,.6) infinite both}" +
  ".h3d-trails .h3d-t{stroke:#ff4a3a}.h3d-trails .h3d-h{stroke:#ffe9c2}" +
  "[data-still] .h3d-trails path,[data-failed] .h3d-trails path{animation-iteration-count:3}[data-still] .h3d-dashes{display:none}" +
  ".h3d-blur{filter:blur(1.4px)}" +
  ".h3d-signglow{opacity:0;animation:h3d-sign-on 1.6s ease-out .3s forwards}:root:not(.dark) .h3d-signglow{display:none}" +
  "@media (prefers-reduced-motion: reduce){.h3d-trails{display:none}}";

const POSTER_CSS = TRAIL_CSS +
  ".h3d-wrap{background:#0c0d0f}:root:not(.dark) .h3d-wrap{background:#cfdde9}" +
  ".dark .hero-day{display:none}:root:not(.dark) .hero-night{display:none}";

/** Light trails drawn over the poster, along its lanes toward the vanishing point. Pure CSS and SVG. */
function LightTrails() {
  const lines: { d: string; cls: "t" | "h"; dur: number; delay: number }[] = [
    { d: "M47 100 L62 46", cls: "t", dur: 3.1, delay: 0 },
    { d: "M66 100 L63 46", cls: "t", dur: 3.9, delay: 1.1 },
    { d: "M58 100 L62.5 46", cls: "t", dur: 4.6, delay: 2.4 },
    { d: "M62 46 L10 100", cls: "h", dur: 2.6, delay: 0.4 },
    { d: "M62 46 L27 100", cls: "h", dur: 3.4, delay: 1.7 },
    { d: "M62 46 L38 100", cls: "h", dur: 4.2, delay: 0.9 },
  ];
  return (
    <svg
      aria-hidden="true"
      className="h3d-trails"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
    >
      <radialGradient id="h3d-sign" cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor="#3dd9a0" stopOpacity="0.5" />
        <stop offset="1" stopColor="#3dd9a0" stopOpacity="0" />
      </radialGradient>
      <rect className="h3d-signglow" x="44" y="14" width="42" height="28" fill="url(#h3d-sign)" />
      <g className="h3d-blur">
        {lines.map((l, i) => (
          <path
            key={i}
            d={l.d}
            pathLength={100}
            className={`h3d-${l.cls}`}
            style={{ animationDuration: `${l.dur}s`, animationDelay: `${l.delay}s` }}
          />
        ))}
      </g>
    </svg>
  );
}

const LABEL =
  "Animated view of Interstate 35 with moving traffic and overhead guide signs, at night in the dark theme and by day in the light theme. Illustrative.";

export function HeroScene3DLazy({
  className,
  progress,
  posterRef,
  onProgress,
  onReady,
  onFail,
}: {
  className?: string;
  /** Smoothed scroll progress along the highway, 0 to 1. The scene reads it every frame. */
  progress?: MutableRefObject<number>;
  /** The poster layer, so the page can dolly it with the scroll while the 3D scene is not there. */
  posterRef?: RefObject<HTMLDivElement | null>;
  /** Real asset load progress, 0 to 100, for the intro screen. */
  onProgress?: (percent: number) => void;
  /** The live scene is rendering. */
  onReady?: () => void;
  /** WebGL is unavailable or the scene crashed. */
  onFail?: () => void;
}) {
  // Preload only the poster that matches the viewport, so phones do not fetch the desktop one.
  preload("/images/hero/hero-night.webp", {
    as: "image",
    fetchPriority: "high",
    media: "(min-width: 768px)",
  });
  preload("/images/hero/hero-night-mobile.webp", {
    as: "image",
    fetchPriority: "high",
    media: "(max-width: 767px)",
  });
  const [load, setLoad] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  // True when the intro screen is covering the page: the scene loads at once and fades in fast behind it.
  const [intro, setIntro] = useState(false);
  const introOn = useRef<boolean | null>(null);

  useEffect(() => {
    // The poster is the LCP. The 3D scene is a progressive enhancement: it only loads on
    // capable devices, after the page has fully loaded and gone idle, so it never competes
    // with the first paint or the first interactions.
    // ?h3d forces the scene on any device. It is how the poster images are rendered.
    // The gate script on <html> (hero-intro.tsx) decided before first paint. Read once: the intro itself
    // flips the attribute later, and a dev-only effect remount must see the original answer.
    if (introOn.current === null)
      introOn.current = document.documentElement.dataset.heroIntro === "on";
    if (introOn.current) {
      setIntro(true);
      setLoad(true);
      return;
    }
    const force = new URLSearchParams(window.location.search).has("h3d");
    if (!force) {
      const nav = navigator as Navigator & {
        connection?: { saveData?: boolean };
        deviceMemory?: number;
      };
      const noScene =
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        window.matchMedia("(max-width: 767px)").matches ||
        nav.connection?.saveData ||
        (nav.hardwareConcurrency ?? 8) <= 4 ||
        (nav.deviceMemory ?? 8) <= 4 ||
        softwareRenderer();
      if (noScene) {
        // No 3D here: let the light trails play a few cycles on the still, then settle.
        wrap.current?.setAttribute("data-still", "1");
        return;
      }
    }

    // While the intro screen is up, the visitor is already waiting for the scene: start loading at once.
    if (document.documentElement.dataset.heroIntro === "on") {
      const id = requestAnimationFrame(() => setLoad(true));
      return () => cancelAnimationFrame(id);
    }

    // Start on the first sign of a real visitor (pointer, scroll, key, touch), or after a long quiet
    // fallback, always after the page has loaded and the main thread is idle.
    let cancelled = false;
    let fallback: ReturnType<typeof setTimeout> | undefined;
    let idle: number | undefined;
    const events = [
      "pointermove",
      "pointerdown",
      "wheel",
      "scroll",
      "keydown",
      "touchstart",
    ] as const;
    const start = () => {
      if (cancelled) return;
      cancelled = true;
      cleanup();
      const go = () => setLoad(true);
      if ("requestIdleCallback" in window)
        idle = window.requestIdleCallback(go, { timeout: 1000 });
      else go();
    };
    const arm = () => {
      for (const e of events)
        window.addEventListener(e, start, { once: true, passive: true });
      // Do not wait for a visitor who only looks: start when the main thread is idle after load, or on the
      // first interaction, whichever comes first.
      fallback = setTimeout(start, 1500);
      if ("requestIdleCallback" in window) window.requestIdleCallback(start, { timeout: 1500 });
    };
    function cleanup() {
      window.removeEventListener("load", arm);
      for (const e of events) window.removeEventListener(e, start);
      if (fallback) clearTimeout(fallback);
    }
    if (document.readyState === "complete") arm();
    else window.addEventListener("load", arm, { once: true });
    return () => {
      cancelled = true;
      cleanup();
      if (idle !== undefined && "cancelIdleCallback" in window)
        window.cancelIdleCallback(idle);
    };
  }, []);

  const handleReady = useCallback(() => {
    setReady(true);
    onReady?.();
  }, [onReady]);
  const onError = useCallback(() => {
    setFailed(true);
    onFail?.();
  }, [onFail]);
  const living = !ready && !failed;

  return (
    <div
      role="img"
      aria-label={LABEL}
      ref={wrap}
      data-failed={failed ? "1" : undefined}
      className={`h3d-wrap ${className ?? ""}`}
      style={{ position: "absolute", inset: 0, overflow: "hidden" }}
    >
      <style>{POSTER_CSS}</style>
      <div
        ref={posterRef}
        style={{
          position: "absolute",
          inset: 0,
          transformOrigin: "62% 52%",
          willChange: "transform",
        }}
      >
        {(["night", "day"] as const).map((mode) => (
          <picture key={mode} className={`hero-${mode}`} style={{ position: "absolute", inset: 0 }}>
            <source media="(max-width: 767px)" srcSet={`/images/hero/hero-${mode}-mobile.webp`} />
            {/* Pre-sized WebP posters, served as they are. The theme class on <html> picks one in CSS. Decorative: the wrapper carries the label. */}
            <img
              src={`/images/hero/hero-${mode}.webp`}
              alt=""
              width={1920}
              height={1080}
              fetchPriority={mode === "night" ? "high" : "auto"}
              loading={mode === "night" ? "eager" : "lazy"}
              decoding="async"
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
            />
          </picture>
        ))}
        {living && <LightTrails />}
      </div>
      {load && !failed && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            opacity: ready ? 1 : 0,
            transition: intro ? "opacity 260ms ease-out" : "opacity 600ms ease-out",
          }}
        >
          <HeroScene3D
            onReady={handleReady}
            onError={onError}
            onProgress={onProgress}
            progress={progress}
          />
        </div>
      )}
    </div>
  );
}

export default HeroScene3DLazy;
