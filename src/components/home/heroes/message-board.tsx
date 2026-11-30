"use client";

import { useEffect, useRef } from "react";
import { dotBlock, dotSet, dotWrap } from "./signal-dotfont";

const WIPE = 0.55; // s for a new message to paint across the board
const MAX_DPR = 2;

type Colors = {
  dark: boolean;
  ink: string;
  ink3: string;
  raised: string;
  line: string;
  paint: string;
};

function readColors(): Colors {
  const root = document.documentElement;
  const cs = getComputedStyle(root);
  const v = (name: string) => cs.getPropertyValue(name).trim();
  return {
    dark: root.classList.contains("dark"),
    ink: v("--ink"),
    ink3: v("--ink-3"),
    raised: v("--raised"),
    line: v("--line"),
    paint: v("--paint"),
  };
}

/**
 * A changeable message sign: a grid of dots lit in sign yellow. Messages are set in a 5 x 7 dot font (see
 * signal-dotfont.ts) at the largest dot size where every message fits, and cached per message.
 * The board is controlled: when `index` changes, the new message wipes across in the direction of travel
 * (left to right going forward, right to left going back). It draws only while a wipe runs; otherwise it is
 * idle. Under reduced motion the new message replaces the old one at once.
 */
export default function MessageBoard({
  messages,
  index,
  dir,
}: {
  messages: string[];
  index: number;
  dir: 1 | -1;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const goRef = useRef<((i: number, d: 1 | -1) => void) | null>(null);
  const key = messages.join("|");

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !parent || !ctx) return;
    const msgs = key.split("|");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    let colors = readColors();
    let w = 0;
    let h = 0;
    let cols = 0;
    let rows = 0;
    let pitch = 6;
    let ox = 0;
    let oy = 0;
    let cur = 0;
    let prev = 0;
    let wipeDir: 1 | -1 = 1;
    let wipeT = WIPE; // >= WIPE means no wipe in progress
    let raf = 0;
    let last = 0;
    let visible = true;
    const grids = new Map<number, Uint8Array>();

    const raster = (i: number) => {
      const hit = grids.get(i);
      if (hit) return hit;
      const grid = new Uint8Array(cols * rows);
      if (cols && rows) dotSet(msgs[i] ?? "", cols, rows, grid);
      grids.set(i, grid);
      return grid;
    };

    const draw = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!cols || !rows) return;
      const dpr = canvas.width / Math.max(1, w);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const now = raster(cur);
      const before = raster(prev);
      // The wipe front, in columns from the leading edge. Columns in the band just behind it are dark for a
      // beat, the way a board blanks before it redraws.
      const front = wipeT < WIPE ? (wipeT / WIPE) * (cols + 6) : Infinity;
      const r = pitch * 0.36;
      const state = (x: number) => {
        const p = wipeDir === 1 ? x : cols - 1 - x;
        if (p < front - 3) return 1; // new
        if (p < front) return 0; // blank band
        return 2; // old
      };

      ctx.fillStyle = colors.dark ? colors.raised : colors.ink;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = colors.dark ? colors.line : colors.ink3;
      ctx.globalAlpha = colors.dark ? 1 : 0.28;
      ctx.beginPath();
      for (let x = 0; x < cols; x++) {
        const s = state(x);
        const g = s === 1 ? now : before;
        for (let y = 0; y < rows; y++) {
          if (s !== 0 && g[y * cols + x]) continue;
          const cx = ox + x * pitch;
          const cy = oy + y * pitch;
          ctx.moveTo(cx + r, cy);
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
        }
      }
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = colors.paint;
      ctx.beginPath();
      for (let x = 0; x < cols; x++) {
        const s = state(x);
        if (s === 0) continue;
        const g = s === 1 ? now : before;
        for (let y = 0; y < rows; y++) {
          if (!g[y * cols + x]) continue;
          const cx = ox + x * pitch;
          const cy = oy + y * pitch;
          ctx.moveTo(cx + r, cy);
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
        }
      }
      ctx.fill();
      if (canvas.dataset.on !== "1") canvas.dataset.on = "1";
    };

    const frame = (t: number) => {
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 1 / 60);
      last = t;
      wipeT += dt;
      draw();
      raf = wipeT < WIPE && visible ? requestAnimationFrame(frame) : 0;
      if (!raf) {
        wipeT = WIPE;
        prev = cur;
        draw();
      }
    };

    goRef.current = (i: number, d: 1 | -1) => {
      if (i === cur) return;
      prev = cur; // an interrupted wipe restarts from the message last set
      cur = i;
      wipeDir = d;
      if (reduce.matches || !visible || document.hidden) {
        wipeT = WIPE;
        prev = cur;
        draw();
        return;
      }
      wipeT = 0;
      last = 0;
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const resize = () => {
      const rect = parent.getBoundingClientRect();
      w = Math.round(rect.width);
      h = Math.round(rect.height);
      const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      // The largest dot pitch at which every message fits in at most four lines, with a dot of margin.
      const fits = (c: number, r: number) =>
        msgs.every((m) => {
          const n = dotWrap(m, c - 2).length;
          return n <= 4 && dotBlock(n) + 2 <= r;
        });
      pitch = Math.max(2.5, h / 14);
      for (; pitch > 2.5; pitch -= 0.25) {
        cols = Math.floor((w - pitch) / pitch);
        rows = Math.floor((h - pitch) / pitch);
        if (fits(cols, rows)) break;
      }
      cols = Math.max(0, Math.floor((w - pitch) / pitch));
      rows = Math.max(0, Math.floor((h - pitch) / pitch));
      ox = (w - cols * pitch) / 2 + pitch / 2;
      oy = (h - rows * pitch) / 2 + pitch / 2;
      grids.clear();
      draw();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(parent);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(canvas);
    const mo = new MutationObserver(() => {
      colors = readColors();
      draw();
    });
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style"],
    });
    resize();

    return () => {
      goRef.current = null;
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
  }, [key]);

  useEffect(() => {
    goRef.current?.(index, dir);
  }, [index, dir]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 block opacity-0 transition-opacity duration-500 ease-road data-[on='1']:opacity-100"
    />
  );
}
