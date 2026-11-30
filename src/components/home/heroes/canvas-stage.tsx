"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

/** Theme colors read from the CSS custom properties on <html>, so the canvas follows both themes. */
export type Palette = {
  dark: boolean;
  bg: string;
  surface: string;
  raised: string;
  ink: string;
  ink2: string;
  ink3: string;
  line: string;
  lineStrong: string;
  paint: string;
  paintInk: string;
  sign: string;
  signInk: string;
  mono: string;
  sans: string;
  display: string;
};

export type Pointer = {
  /** CSS px, relative to the canvas. */
  x: number;
  y: number;
  /** Over the canvas (or a recent tap on it). */
  active: boolean;
  /** 0 to 1, eased toward `active`, for soft fades. */
  presence: number;
};

/** A 2D scene. `step` advances the simulation, `draw` paints one frame. Sizes are CSS px. */
export type Scene = {
  resize(width: number, height: number): void;
  step(dt: number, pointer: Pointer): void;
  draw(ctx: CanvasRenderingContext2D, palette: Palette, pointer: Pointer): void;
  /** Seconds simulated before the still frame drawn under reduced motion. */
  warmup?: number;
};

function readPalette(): Palette {
  const root = document.documentElement;
  const cs = getComputedStyle(root);
  const v = (name: string) => cs.getPropertyValue(name).trim();
  return {
    dark: root.classList.contains("dark"),
    bg: v("--bg"),
    surface: v("--surface"),
    raised: v("--raised"),
    ink: v("--ink"),
    ink2: v("--ink-2"),
    ink3: v("--ink-3"),
    line: v("--line"),
    lineStrong: v("--line-strong"),
    paint: v("--paint"),
    paintInk: v("--paint-ink"),
    sign: v("--sign"),
    signInk: v("--sign-ink"),
    mono: v("--font-overpass-mono") || "ui-monospace, monospace",
    sans: v("--font-overpass") || "sans-serif",
    display: v("--font-barlow") || "sans-serif",
  };
}

const MAX_DPR = 2;
const STEP = 1 / 60;

/**
 * Runs a 2D canvas scene. Sizes itself to its parent (ResizeObserver), caps the pixel ratio at 2, runs only
 * while it is on screen and the tab is visible, follows the theme class on <html>, and tracks the pointer
 * on the whole window (the canvas itself never takes pointer events, so it can sit behind text and buttons).
 * Under prefers-reduced-motion it simulates a few seconds and paints one still frame.
 */
export function CanvasStage({ create, className }: { create: () => Scene; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !parent || !ctx) return;

    const scene = create();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointer: Pointer = { x: -1e4, y: -1e4, active: false, presence: 0 };
    let palette = readPalette();
    let width = 0;
    let height = 0;
    let raf = 0;
    let last = 0;
    let onScreen = false;
    let warmed = false;
    let tapUntil = 0;

    const paint = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const dpr = canvas.width / Math.max(1, width);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scene.draw(ctx, palette, pointer);
    };

    const still = () => {
      if (!warmed) {
        warmed = true;
        const n = Math.round((scene.warmup ?? 3) / STEP);
        const idle: Pointer = { x: -1e4, y: -1e4, active: false, presence: 0 };
        for (let i = 0; i < n; i++) scene.step(STEP, idle);
      }
      paint();
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : STEP);
      last = now;
      if (tapUntil && now > tapUntil && pointer.active) {
        pointer.active = false;
        tapUntil = 0;
      }
      pointer.presence += ((pointer.active ? 1 : 0) - pointer.presence) * (1 - Math.exp(-dt * 6));
      scene.step(dt, pointer);
      paint();
      if (canvas.dataset.on !== "1") canvas.dataset.on = "1";
    };

    const sync = () => {
      const run = onScreen && !document.hidden && !reduce.matches && width > 0;
      if (run && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      } else if (!run && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (reduce.matches && width > 0) {
        still();
        canvas.dataset.on = "1";
      }
    };

    const resize = () => {
      const r = parent.getBoundingClientRect();
      width = Math.round(r.width);
      height = Math.round(r.height);
      const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      scene.resize(width, height);
      if (!raf) sync();
      if (!raf && width > 0) still();
    };

    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      const inside = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= r.width && pointer.y <= r.height;
      if (e.pointerType === "mouse") {
        pointer.active = inside;
        tapUntil = 0;
      } else if (e.type === "pointerdown" && inside) {
        // Touch and pen: a tap lights the spot for a moment.
        pointer.active = true;
        tapUntil = performance.now() + 1400;
      }
    };
    // Lifting a finger fires pointerleave on <html>; only a mouse leaving should end the highlight,
    // so a tap keeps its spot lit until tapUntil runs out.
    const leave = (e: PointerEvent) => {
      if (e.pointerType === "mouse") pointer.active = false;
    };

    const ro = new ResizeObserver(resize);
    ro.observe(parent);
    const io = new IntersectionObserver(
      ([e]) => {
        onScreen = e.isIntersecting;
        sync();
      },
      { threshold: 0 },
    );
    io.observe(canvas);
    const mo = new MutationObserver(() => {
      palette = readPalette();
      if (!raf) paint();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", sync);
    // Fonts arrive after the first paint; repaint labels once they are in.
    void document.fonts?.ready.then(() => {
      palette = readPalette();
      if (!raf && width > 0) paint();
    });
    resize();

    return () => {
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", sync);
      reduce.removeEventListener("change", sync);
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
  }, [create]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={cn(
        "absolute inset-0 block opacity-0 transition-opacity duration-700 ease-road data-[on='1']:opacity-100",
        className,
      )}
    />
  );
}
