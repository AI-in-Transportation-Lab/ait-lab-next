"use client";

import { useEffect, useRef } from "react";
import { MAX_LIGHTS, MAX_RECTS, TriWriter, VERT_FLOATS, createAsciiGl, type AsciiGl, type Look } from "./ascii-gl";
import { buildAtlas, cellFor, drawFallback, monoFamily } from "./ascii-fallback";
import {
  MAX_VEHICLES,
  aimCamera,
  buildStatic,
  createCamera,
  createTraffic,
  mph,
  project,
  stepTraffic,
  vehicleBounds,
  vehicleLights,
  vehicleQuads,
  type Traffic,
} from "./ascii-world";

const MAX_DPR = 2;
const NAV = 65;
/** Coarse glyph size (CSS px): phones get bigger cells for the size of the screen, so the picture stays legible. */
const FONT_WIDE = 13;
const FONT_NARROW = 12;
/** The square lens, CSS px. */
const LENS_WIDE = 264;
const LENS_NARROW = 160;
/** Vehicles in the simulation. */
const CARS_WIDE = 28;
const CARS_NARROW = 16;
/** Scene texels per CSS px (the offscreen picture the glyphs are read from). */
const SCENE_SCALE = 0.75;
/** Seconds the idle lens stays on one vehicle. */
const DWELL = 5.5;

/* ------------------------------------------------------------------------------------------------ */
/* Theme                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

type Rgb = [number, number, number];
let probe: CanvasRenderingContext2D | null = null;
/** Any CSS colour to 0..1 RGB, by painting one pixel. */
function toRgb(value: string, fallback: Rgb): Rgb {
  if (!value) return fallback;
  if (!probe) {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    probe = c.getContext("2d", { willReadFrequently: true });
  }
  if (!probe) return fallback;
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = "black";
  probe.fillStyle = value;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}

function readColors() {
  const root = document.documentElement;
  const cs = getComputedStyle(root);
  const dark = root.classList.contains("dark");
  const v = (n: string) => cs.getPropertyValue(n).trim();
  // Yellow on night; the darker accent ink by day, where yellow glyphs would vanish on the pale page.
  const accentVar = v(dark ? "--paint" : "--paint-ink");
  return {
    dark,
    bgCss: v("--bg"),
    inkCss: v("--ink"),
    accentCss: accentVar,
    bg: toRgb(v("--bg"), dark ? [0.05, 0.05, 0.06] : [0.94, 0.93, 0.92]),
    ink: toRgb(v("--ink"), dark ? [0.95, 0.95, 0.93] : [0.06, 0.07, 0.07]),
    accent: toRgb(accentVar, [1, 0.78, 0.17]),
  };
}

/* ------------------------------------------------------------------------------------------------ */
/* Layout                                                                                           */
/* ------------------------------------------------------------------------------------------------ */

type Box = { x0: number; y0: number; x1: number; y1: number };

/** One box per line of text and per button inside `el`, relative to `origin`. The glyphs thin out around these. */
function textBoxes(el: Element, origin: DOMRect, out: Float32Array, start: number) {
  let n = start;
  const add = (r: DOMRect) => {
    if (r.width === 0 || r.height === 0 || n >= MAX_RECTS) return;
    out[n * 4] = r.left - origin.left;
    out[n * 4 + 1] = r.top - origin.top;
    out[n * 4 + 2] = r.right - origin.left;
    out[n * 4 + 3] = r.bottom - origin.top;
    n++;
  };
  const range = document.createRange();
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    if (!t.textContent?.trim() || t.parentElement?.closest("style, a, button")) continue;
    range.selectNodeContents(t);
    for (const r of range.getClientRects()) add(r);
  }
  for (const a of el.querySelectorAll("a, button")) add(a.getBoundingClientRect());
  return n;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / Math.max(1e-3, b - a)));
  return t * t * (3 - 2 * t);
};

/* ------------------------------------------------------------------------------------------------ */
/* Overlay text (the model layer), written into the coarse grid                                     */
/* ------------------------------------------------------------------------------------------------ */

type Grid = { cols: number; rows: number; data: Uint8Array; c0: number; r0: number; c1: number; r1: number };

/** Put a character at (c, r) if it is inside the clip (the lens), `ink` for the lens label. */
function put(g: Grid, c: number, r: number, code: number, clip = true, ink = false) {
  if (c < 0 || r < 0 || c >= g.cols || r >= g.rows) return;
  if (clip && (c < g.c0 || c >= g.c1 || r < g.r0 || r >= g.r1)) return;
  // First writer wins: vehicles go nearest first, so a nearer box is never drawn over.
  if (g.data[r * g.cols + c]) return;
  g.data[r * g.cols + c] = ink ? code + 128 : code;
}
function putText(g: Grid, c: number, r: number, s: string, clip = true, ink = false) {
  for (let i = 0; i < s.length; i++) put(g, c + i, r, s.charCodeAt(i), clip, ink);
  return c + s.length;
}
function putNum(g: Grid, c: number, r: number, n: number, digits: number, clip = true, ink = false) {
  let v = Math.max(0, Math.floor(n));
  for (let i = digits - 1; i >= 0; i--) {
    put(g, c + i, r, 48 + (v % 10), clip, ink);
    v = Math.floor(v / 10);
  }
  return c + digits;
}

/* ------------------------------------------------------------------------------------------------ */
/* Component                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

/**
 * A traffic camera over a night highway, drawn as characters. The canvas sits behind the words
 * (pointer-events none, aria-hidden). Runs only while on screen and the tab is visible, follows the theme,
 * tracks the pointer on the window, paints a still frame under reduced motion (the lens still answers the
 * pointer, without animation) and falls back to a still 2D render without WebGL2.
 */
export default function AsciiScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const flatRef = useRef<HTMLCanvasElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  const rateRef = useRef<HTMLSpanElement>(null);
  const hintRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const flat = flatRef.current;
    const caption = captionRef.current;
    const rateEl = rateRef.current;
    const hintEl = hintRef.current;
    const section = canvas?.closest("section");
    if (!canvas || !flat || !caption || !rateEl || !hintEl || !section) return;
    const copyEl = section.querySelector("[data-hero-copy]");

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    let colors = readColors();
    let family = monoFamily();
    let disposed = false;
    let raf = 0;
    let pending = 0;
    let last = 0;
    let onScreen = false;
    let fontsReady = false;
    let g: AsciiGl | null = null;
    let ctx2d: CanvasRenderingContext2D | null = null;

    // World.
    const cam = createCamera();
    let wide = window.matchMedia("(min-width: 1024px)").matches;
    let traffic: Traffic = createTraffic(wide ? CARS_WIDE : CARS_NARROW);
    for (let i = 0; i < 120; i++) stepTraffic(traffic, 1 / 20);
    const staticW = new TriWriter(new Float32Array(400000));
    buildStatic(staticW);
    const vehW = new TriWriter(new Float32Array(MAX_VEHICLES * 2 * 5 * 6 * VERT_FLOATS));

    // Per-frame buffers.
    const cars = new Float32Array(MAX_VEHICLES * 4);
    const lights = new Float32Array(MAX_LIGHTS * 4);
    const lw = new Float32Array(8);
    const pt = new Float32Array(2);
    const bounds = new Float32Array(6);
    const boxes = new Float32Array(MAX_VEHICLES * 5); // x0, y0, x1, y1, depth (CSS px)
    const order = new Int32Array(MAX_VEHICLES);
    const lens = new Float32Array(4);
    let lightCount = 0;
    let grid: Grid = { cols: 1, rows: 1, data: new Uint8Array(1), c0: 0, r0: 0, c1: 0, r1: 0 };

    // Layout.
    const rects = new Float32Array(MAX_RECTS * 4);
    const look: Look = {
      ink: colors.ink,
      bg: colors.bg,
      accent: colors.accent,
      rects,
      rectCount: 0,
      fade: [NAV, NAV + 48, 1e5, 1e5],
      clear: [8, 64],
    };
    let width = 1;
    let height = 1;
    let dpr = 1;
    let cellW = 16; // device px
    let cellH = 32;
    let fontCss = FONT_WIDE;
    let lensCss = LENS_WIDE;
    const copy: Box = { x0: 0, y0: 0, x1: 0, y1: 0 };
    const capBox: Box = { x0: 0, y0: 0, x1: 0, y1: 0 };
    /** Would a lens of this half size at (x, y) touch the words or the caption (with a margin)? */
    const hits = (b: Box, x: number, y: number, half: number, pad: number) =>
      x + half > b.x0 - pad && x - half < b.x1 + pad && y + half > b.y0 - pad && y - half < b.y1 + pad;
    const onWords = (x: number, y: number, half: number, pad: number) =>
      hits(copy, x, y, half, pad) || hits(capBox, x, y, half, pad);

    // Pointer, lens and playback.
    const pointer = { cx: -1e4, cy: -1e4, active: false, until: 0, touch: false };
    const lensC = { x: -1, y: -1, presence: 0 };
    let target = -1;
    let dwell = 0;
    let frozen = false;
    let rate = 1;
    let shownRate = -3;
    let settled = false;
    let progress = 0;

    /* Mask (mirrors the cell shader): may a glyph go at this CSS point. */
    const maskAt = (x: number, y: number) => {
      let m = smooth(look.fade[0], look.fade[1], y) * (1 - smooth(look.fade[2], look.fade[3], y));
      let dist = 1e5;
      for (let i = 0; i < look.rectCount; i++) {
        const qx = Math.max(rects[i * 4] - x, x - rects[i * 4 + 2], 0);
        const qy = Math.max(rects[i * 4 + 1] - y, y - rects[i * 4 + 3], 0);
        dist = Math.min(dist, Math.hypot(qx, qy));
      }
      m *= smooth(look.clear[0], look.clear[1], dist);
      return m;
    };

    const aim = () => {
      if (wide) {
        // Camera over the road (as on a sign gantry), looking down it: the lanes fan out from a vanishing
        // point right of centre across the whole width, and the sky above is open ground for the words.
        aimCamera(cam, width, height, { eye: [3, 14, 30], look: [1, 0, -100], fov: 48, vx: 0.68, vy: 0.31 });
      } else {
        // Phones: the road comes up the screen under the words.
        aimCamera(cam, width, height, { eye: [9, 17, 34], look: [1, 0, -70], fov: 38, vx: 0.58, vy: 0.5 });
      }
    };

    const placeCaption = () => {
      const cw = caption.offsetWidth;
      const chh = caption.offsetHeight;
      let x: number;
      let y: number;
      if (wide) {
        // Right edge of the page's 1440px container, as the words sit on its left edge.
        x = Math.min(width, (width + 1440) / 2) - cw - 32;
        y = NAV + 28;
      } else {
        x = 16;
        y = copy.y1 + 28;
      }
      caption.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
      return { x0: x, y0: y, x1: x + cw, y1: y + chh };
    };

    const layoutNow = () => {
      const r = canvas.getBoundingClientRect();
      width = Math.max(1, Math.round(r.width));
      height = Math.max(1, Math.round(r.height));
      const nowWide = window.matchMedia("(min-width: 1024px)").matches;
      if (nowWide !== wide) {
        wide = nowWide;
        traffic = createTraffic(wide ? CARS_WIDE : CARS_NARROW);
        for (let i = 0; i < 120; i++) stepTraffic(traffic, 1 / 20);
        target = -1;
      }
      fontCss = wide ? FONT_WIDE : FONT_NARROW;
      lensCss = wide ? LENS_WIDE : LENS_NARROW;
      let n = copyEl ? textBoxes(copyEl, r, rects, 0) : 0;
      copy.x0 = copy.y0 = Infinity;
      copy.x1 = copy.y1 = -Infinity;
      for (let i = 0; i < n; i++) {
        copy.x0 = Math.min(copy.x0, rects[i * 4]);
        copy.y0 = Math.min(copy.y0, rects[i * 4 + 1]);
        copy.x1 = Math.max(copy.x1, rects[i * 4 + 2]);
        copy.y1 = Math.max(copy.y1, rects[i * 4 + 3]);
      }
      if (!n) Object.assign(copy, { x0: 0, y0: 0, x1: 0, y1: 0 });
      const cap = placeCaption();
      Object.assign(capBox, cap);
      if (n < MAX_RECTS) {
        rects[n * 4] = cap.x0;
        rects[n * 4 + 1] = cap.y0;
        rects[n * 4 + 2] = cap.x1;
        rects[n * 4 + 3] = cap.y1;
        n++;
      }
      look.rectCount = n;
      // Characters start below the nav and drop out toward the hero's bottom edge, gone just above it.
      const dissolve = Math.min(height * 0.42, wide ? 420 : 230);
      look.fade = [NAV + 4, NAV + 60, height - dissolve, height - 8];
      look.clear = wide ? [10, 96] : [8, 56];
      aim();
    };

    const setupGrid = () => {
      dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      const cell = cellFor(family, fontCss * dpr);
      cellW = cell.w;
      cellH = cell.h;
      const devW = Math.max(1, Math.round(width * dpr));
      const devH = Math.max(1, Math.round(height * dpr));
      canvas.width = flat.width = devW;
      canvas.height = flat.height = devH;
      if (g) {
        const { cols, rows } = g.resize({ devW, devH, cssW: width, cssH: height, dpr, cellW, cellH, sceneScale: SCENE_SCALE });
        grid = { cols, rows, data: new Uint8Array(cols * rows), c0: 0, r0: 0, c1: 0, r1: 0 };
        if (fontsReady) {
          g.setAtlas(buildAtlas(family, fontCss * dpr, cellW, cellH), buildAtlas(family, (fontCss * dpr) / 2, cellW / 2, cellH / 2));
        }
      }
    };

    /* Simulation and the model layer. */

    const projectVehicles = () => {
      // Lights the camera sees, and every vehicle's box on screen.
      lightCount = 0;
      for (let i = 0; i < traffic.n; i++) {
        const dir = traffic.lane[i] < 3 ? -1 : 1;
        cars[i * 4] = traffic.x[i];
        cars[i * 4 + 1] = traffic.z[i] + (dir * (traffic.kind[i] === 2 ? 8 : 2.3));
        cars[i * 4 + 2] = dir;
        cars[i * 4 + 3] = dir > 0 ? 1 : 0.7;

        vehicleLights(traffic, i, lw, 0);
        for (let k = 0; k < 2; k++) {
          const depth = project(cam, lw[k * 4], lw[k * 4 + 1], lw[k * 4 + 2], pt);
          if (!depth || lightCount >= MAX_LIGHTS) continue;
          if (pt[0] < -20 || pt[0] > width + 20 || pt[1] < -20 || pt[1] > height + 20) continue;
          const o = lightCount * 4;
          lights[o] = pt[0];
          lights[o + 1] = pt[1];
          lights[o + 2] = Math.min(10, Math.max(1.5, (0.3 * cam.focal) / depth));
          lights[o + 3] = lw[k * 4 + 3] * Math.min(1, Math.max(0.3, 1.3 - depth / 300));
          lightCount++;
        }

        vehicleBounds(traffic, i, bounds);
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, dmin = Infinity;
        let ok = true;
        for (let c = 0; c < 8 && ok; c++) {
          const d = project(cam, bounds[c & 1 ? 3 : 0], bounds[c & 2 ? 4 : 1], bounds[c & 4 ? 5 : 2], pt);
          if (!d) ok = false;
          x0 = Math.min(x0, pt[0]);
          y0 = Math.min(y0, pt[1]);
          x1 = Math.max(x1, pt[0]);
          y1 = Math.max(y1, pt[1]);
          dmin = Math.min(dmin, d);
        }
        const b = i * 5;
        boxes[b] = x0;
        boxes[b + 1] = y0;
        boxes[b + 2] = x1;
        boxes[b + 3] = y1;
        boxes[b + 4] = ok ? dmin : 0;
      }
    };

    /** Choose a vehicle for the idle lens to follow: in the open part of the picture, at a readable size. */
    const pickTarget = () => {
      let best = -1;
      let bestScore = -Infinity;
      const half = lensCss / 2;
      const deep = look.fade[2] + (look.fade[3] - look.fade[2]) * 0.4;
      // First a fresh vehicle at a comfortable distance; failing that, any detectable one (the current
      // one included), so the lens keeps working rather than parking on empty road.
      for (let pass = 0; pass < 2 && best < 0; pass++) {
        for (let i = 0; i < traffic.n; i++) {
          const b = i * 5;
          const d = boxes[b + 4];
          if (!d || (pass === 0 && (d < 28 || d > 150 || i === target))) continue;
          const cx = (boxes[b] + boxes[b + 2]) / 2;
          const cy = (boxes[b + 1] + boxes[b + 3]) / 2;
          if (cx < half * 0.6 || cx > width - half * 0.6 || cy < NAV + half || cy > deep) continue;
          if (maskAt(cx, cy) < 0.6) continue;
          // Big enough to be detected (see writeOverlay), so the lens never sits on nothing.
          if (boxes[b + 3] - boxes[b + 1] < (cellH / dpr) * 1.3 || boxes[b + 2] - boxes[b] < (cellW / dpr) * 2.5) continue;
          // The whole lens must clear the words.
          if (onWords(cx, cy, half, 24)) continue;
          // Prefer vehicles still well ahead of the camera (they stay in frame), with a bit of chance.
          const score = -Math.abs(d - 70) + traffic.rand() * 30;
          if (score > bestScore) {
            bestScore = score;
            best = i;
          }
        }
      }
      target = best;
      dwell = 0;
    };

    const updateLens = (dt: number, still: boolean) => {
      const now = performance.now();
      if (pointer.until && now > pointer.until) {
        pointer.active = false;
        pointer.until = 0;
      }
      const r = canvas.getBoundingClientRect();
      const px = pointer.cx - r.left;
      const py = pointer.cy - r.top;
      const inside = px >= 0 && py >= 0 && px <= r.width && py <= r.height;
      // Over the words the lens steps aside, so reading and the buttons are left alone.
      const pad = 18;
      const overCopy = px > copy.x0 - pad && px < copy.x1 + pad && py > copy.y0 - pad && py < copy.y1 + pad;
      let tx = lensC.x;
      let ty = lensC.y;
      let want = 1;
      if (pointer.active && inside) {
        tx = px;
        ty = py;
        if (overCopy) want = 0;
      } else {
        dwell += dt;
        const b = target * 5;
        const tcx = (boxes[b] + boxes[b + 2]) / 2;
        const tcy = (boxes[b + 1] + boxes[b + 3]) / 2;
        const lost =
          target < 0 ||
          boxes[b + 3] - boxes[b + 1] < (cellH / dpr) * 1.1 ||
          onWords(tcx, tcy, lensCss / 2, 12) ||
          !boxes[b + 4] ||
          (boxes[b] + boxes[b + 2]) / 2 > width - lensCss / 2 ||
          (boxes[b + 1] + boxes[b + 3]) / 2 > look.fade[2] + (look.fade[3] - look.fade[2]) * 0.5 ||
          maskAt((boxes[b] + boxes[b + 2]) / 2, (boxes[b + 1] + boxes[b + 3]) / 2) < 0.4;
        if (lost || dwell > DWELL) pickTarget();
        if (target >= 0) {
          const t = target * 5;
          tx = (boxes[t] + boxes[t + 2]) / 2;
          ty = (boxes[t + 1] + boxes[t + 3]) / 2;
        } else if (lensC.x < 0) want = 0;
        // No vehicle to follow right now: the lens holds where it is until one comes along.
      }
      // The lens belongs to the picture: it closes as it goes down into the dissolve, and the idle lens
      // retires once the hero is scrolled away, so nothing hard is left at the seam.
      const span = look.fade[3] - look.fade[2];
      if (pointer.active && inside) want *= 1 - smooth(look.fade[2] + span * 0.45, look.fade[2] + span * 0.85, ty);
      else want *= (1 - smooth(look.fade[2], look.fade[2] + span * 0.5, ty)) * (1 - smooth(0.15, 0.3, progress));
      if (lensC.x < 0 || still) {
        lensC.x = tx;
        lensC.y = ty;
      } else {
        const k = pointer.active && inside ? 1 : 1 - Math.exp(-dt * 2.4);
        lensC.x += (tx - lensC.x) * k;
        lensC.y += (ty - lensC.y) * k;
      }
      lensC.presence = still ? want : lensC.presence + (want - lensC.presence) * (1 - Math.exp(-dt * 7));

      // Snap the square to whole coarse cells, so its edge never cuts through a character.
      const size = lensCss * (0.25 + 0.75 * lensC.presence);
      if (lensC.presence < 0.04) {
        lens[0] = lens[1] = lens[2] = lens[3] = 0;
        grid.c0 = grid.r0 = grid.c1 = grid.r1 = 0;
        return;
      }
      const ncol = Math.max(2, Math.round((size * dpr) / cellW));
      const nrow = Math.max(2, Math.round((size * dpr) / cellH));
      let c0 = Math.round((lensC.x * dpr) / cellW - ncol / 2);
      let r0 = Math.round((lensC.y * dpr) / cellH - nrow / 2);
      c0 = Math.max(0, Math.min(grid.cols - ncol, c0));
      r0 = Math.max(Math.ceil(((NAV + 12) * dpr) / cellH), Math.min(grid.rows - nrow, r0));
      grid.c0 = c0;
      grid.r0 = r0;
      grid.c1 = c0 + ncol;
      grid.r1 = r0 + nrow;
      lens[0] = c0 * cellW;
      lens[1] = r0 * cellH;
      lens[2] = (c0 + ncol) * cellW;
      lens[3] = (r0 + nrow) * cellH;
    };

    /** Detection brackets, track id and speed for every vehicle under the lens; a label on the lens. */
    const writeOverlay = () => {
      grid.data.fill(0);
      if (grid.c1 <= grid.c0) return;
      const cw = cellW / dpr;
      const ch = cellH / dpr;
      // Nearest first (see put).
      let n = 0;
      for (let i = 0; i < traffic.n; i++) {
        const b = i * 5;
        if (!boxes[b + 4]) continue;
        const lx0 = lens[0] / dpr, ly0 = lens[1] / dpr, lx1 = lens[2] / dpr, ly1 = lens[3] / dpr;
        if (boxes[b + 2] < lx0 || boxes[b] > lx1 || boxes[b + 3] < ly0 || boxes[b + 1] > ly1) continue;
        if (maskAt((boxes[b] + boxes[b + 2]) / 2, (boxes[b + 1] + boxes[b + 3]) / 2) < 0.3) continue;
        // Too small to bracket legibly: no detection (as a real detector has a minimum size).
        if (boxes[b + 3] - boxes[b + 1] < ch * 1.1 || boxes[b + 2] - boxes[b] < cw * 2) continue;
        let j = n++;
        while (j > 0 && boxes[order[j - 1] * 5 + 4] > boxes[b + 4]) {
          order[j] = order[j - 1];
          j--;
        }
        order[j] = i;
      }
      for (let k = 0; k < n; k++) {
        const i = order[k];
        const b = i * 5;
        const c0 = Math.floor(boxes[b] / cw);
        const c1 = Math.floor(boxes[b + 2] / cw);
        const r0 = Math.floor(boxes[b + 1] / ch);
        const r1 = Math.floor(boxes[b + 3] / ch);
        if (c1 - c0 >= 3 && r1 - r0 >= 2) {
          // Corner brackets.
          for (let r = r0; r <= r1; r += r1 - r0) {
            put(grid, c0, r, 43);
            put(grid, c1, r, 43);
            put(grid, c0 + 1, r, 45);
            put(grid, c1 - 1, r, 45);
          }
          if (r1 - r0 >= 3) {
            put(grid, c0, r0 + 1, 124);
            put(grid, c1, r0 + 1, 124);
            put(grid, c0, r1 - 1, 124);
            put(grid, c1, r1 - 1, 124);
          }
        } else {
          const rm = Math.round((r0 + r1) / 2);
          put(grid, c0 - 1, rm, 91);
          put(grid, Math.max(c1, c0) + 1, rm, 93);
        }
        // Readout: track id and speed from the simulation, above the box (below it at the lens top), and
        // only where it does not run into a nearer vehicle's readout.
        const lr = r0 - 1 >= grid.r0 ? r0 - 1 : r1 + 1;
        let free = true;
        for (let q = Math.max(grid.c0, Math.min(grid.c1 - 9, c0)) - 1; q < Math.max(grid.c0, Math.min(grid.c1 - 9, c0)) + 10 && free; q++) {
          if (q >= 0 && q < grid.cols && lr >= 0 && lr < grid.rows && grid.data[lr * grid.cols + q]) free = false;
        }
        if (!free) continue;
        // Keep the readout whole inside the lens where the box runs past its edge.
        const lc = Math.max(grid.c0, Math.min(grid.c1 - 9, c0));
        put(grid, lc, lr, 35);
        let c = putNum(grid, lc + 1, lr, traffic.id[i], 2);
        c = putText(grid, c, lr, " ");
        c = putNum(grid, c, lr, mph(traffic.v[i]), 2);
        putText(grid, c, lr, "mph");
      }
      // The lens label, just above its top edge (outside the lens, in ink), once the lens is open.
      if (lensC.presence < 0.9) return;
      const lr = grid.r0 - 1;
      let c = putText(grid, grid.c0, lr, "tracks ", false, true);
      c = putNum(grid, c, lr, n, 2, false, true);
      if (rate < 0.01 && !reduce.matches) putText(grid, c, lr, ", paused", false, true);
    };

    const updateCaption = () => {
      // Only builds a new string when the shown value changes.
      const key = reduce.matches || !g ? -2 : rate < 0.01 ? -1 : Math.round(rate * 100);
      if (key === shownRate) return;
      shownRate = key;
      rateEl.textContent = key === -2 ? "still frame" : key === -1 ? "paused" : `${(key / 100).toFixed(2)}x`;
    };

    /* Rendering. */

    const draw = () => {
      if (g) {
        vehW.n = 0;
        for (let i = 0; i < traffic.n; i++) vehicleQuads(vehW, traffic, i);
        const ok = g.render(
          { vp: cam.vp, eye: cam.eye, cars, carCount: traffic.n, lights, lightCount, overlay: grid.data, lens },
          look,
          vehW.data,
          vehW.n,
        );
        if (ok && canvas.dataset.on !== "1") canvas.dataset.on = "1";
      } else if (ctx2d) {
        ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx2d.clearRect(0, 0, width, height);
        drawFallback(
          ctx2d,
          cam,
          traffic,
          lights,
          lightCount,
          { w: cellW / dpr, h: cellH / dpr, font: fontCss },
          family,
          { ink: colors.inkCss, accent: colors.accentCss, mask: maskAt },
        );
        flat.dataset.on = "1";
      }
      if (caption.dataset.on !== "1") caption.dataset.on = "1";
    };

    const step = (dt: number, still: boolean) => {
      // Scrolling the hero away slows the feed toward a freeze frame; a click holds it.
      const r = section.getBoundingClientRect();
      progress = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height * 0.6)));
      const goal = frozen ? 0 : 1 - smooth(0.04, 1, progress);
      rate = still ? goal : rate + (goal - rate) * (1 - Math.exp(-dt * (frozen ? 6 : 3)));
      if (rate < 0.004) rate = 0;
      if (!still) stepTraffic(traffic, dt * rate);
      projectVehicles();
      updateLens(dt, still);
      writeOverlay();
      updateCaption();
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      step(dt, false);
      draw();
    };

    const ready = () => fontsReady && (!!g || !!ctx2d) && width > 1;
    const animated = () => !!g && !reduce.matches;

    /** One frame without advancing time (reduced motion, the fallback, or a pointer move while still). */
    const still = () => {
      if (!ready()) return;
      step(0, true);
      // Reduced motion: the one frame should show the model at work. Advance the (seeded) traffic until a
      // vehicle in the open is big enough to detect, once, so the still always has a few detections.
      if (reduce.matches && !pointer.active && target < 0 && !settled) {
        settled = true;
        for (let k = 0; k < 60 && target < 0; k++) {
          stepTraffic(traffic, 0.5);
          step(0, true);
        }
      }
      draw();
    };
    const requestStill = () => {
      if (pending || raf) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        still();
      });
    };

    const sync = () => {
      const run = ready() && animated() && onScreen && !document.hidden;
      if (run && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      } else if (!run && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (!run) still();
    };

    const resize = () => {
      if (disposed) return;
      layoutNow();
      setupGrid();
      if (!raf) still();
    };

    // The words moved (entrance finished, a line rewrapped): re-measure the keep-out only.
    const measure = () => {
      if (disposed) return;
      layoutNow();
      if (!raf) still();
    };

    const setHint = () => {
      // Says what the feed answers to in this mode: nothing to pause in a still, no lens in the 2D fallback.
      if (ctx2d && !g) hintEl.textContent = "";
      else if (reduce.matches) hintEl.textContent = fine.matches ? "Point to see detections." : "Tap to move the lens.";
      else hintEl.textContent = fine.matches ? "Point to see detections. Click to pause." : "Tap to move the lens. Tap inside it to pause.";
      shownRate = -3;
    };

    /* Input. */
    const interactive = (t: EventTarget | null) =>
      t instanceof Element && !!t.closest("a, button, input, select, textarea, label, [role='button']");

    const move = (e: PointerEvent) => {
      if (e.pointerType === "mouse") {
        pointer.cx = e.clientX;
        pointer.cy = e.clientY;
        pointer.active = true;
        pointer.until = 0;
        pointer.touch = false;
        if (!raf) requestStill();
      }
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      if (x < 0 || y < 0 || x > r.width || y > r.height || interactive(e.target)) return;
      // Touch: a tap inside the lens pauses or resumes; anywhere else moves the lens there for a while.
      const inLens = lens[2] > lens[0] && x * dpr >= lens[0] && x * dpr <= lens[2] && y * dpr >= lens[1] && y * dpr <= lens[3];
      if (inLens) frozen = !frozen;
      else {
        pointer.cx = e.clientX;
        pointer.cy = e.clientY;
      }
      pointer.active = true;
      pointer.touch = true;
      pointer.until = performance.now() + 6000;
      if (!raf) requestStill();
    };
    const click = (e: MouseEvent) => {
      if (pointer.touch || interactive(e.target)) return;
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      if (x < 0 || y < 0 || x > r.width || y > r.height) return;
      if (x > copy.x0 - 18 && x < copy.x1 + 18 && y > copy.y0 - 18 && y < copy.y1 + 18) return;
      frozen = !frozen;
      if (!raf) requestStill();
    };
    const leave = (e: PointerEvent) => {
      // A lifted finger also "leaves" the page; only a mouse leaving ends the lens.
      if (e.pointerType === "mouse") pointer.active = false;
    };

    /* Start. */
    const start = () => {
      if (disposed) return;
      const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: "low-power" });
      g = gl ? createAsciiGl(gl, staticW.data, staticW.n) : null;
      if (!g) ctx2d = flat.getContext("2d");
      canvas.dataset.renderer = g ? "webgl2" : "2d";
      setHint();
      resize();
      sync();
    };

    const onLost = (e: Event) => {
      e.preventDefault();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      g = null;
      ctx2d = flat.getContext("2d");
      canvas.dataset.on = "0";
      resize();
      sync();
    };
    const onRestored = () => {
      const gl = canvas.getContext("webgl2");
      g = gl ? createAsciiGl(gl, staticW.data, staticW.n) : null;
      if (g) {
        ctx2d = null;
        flat.dataset.on = "0";
      }
      resize();
      sync();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(section);
    if (copyEl) ro.observe(copyEl);
    const io = new IntersectionObserver(
      ([e]) => {
        onScreen = e.isIntersecting;
        sync();
      },
      { threshold: 0 },
    );
    io.observe(canvas);
    const mo = new MutationObserver(() => {
      colors = readColors();
      look.ink = colors.ink;
      look.bg = colors.bg;
      look.accent = colors.accent;
      if (!raf) still();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", down, { passive: true });
    window.addEventListener("click", click);
    document.documentElement.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", sync);
    reduce.addEventListener("change", setHint);
    fine.addEventListener("change", setHint);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    copyEl?.addEventListener("animationend", measure);
    setHint();

    // The glyphs are Overpass Mono: build the atlas once the font is in (or after a short wait without it).
    const fontWait = new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, 2500);
      const f = family;
      void Promise.all([document.fonts?.load(`400 16px ${f}`), document.fonts?.ready]).then(() => {
        window.clearTimeout(timer);
        resolve();
      }, resolve);
    });
    void fontWait.then(() => {
      if (disposed) return;
      family = monoFamily();
      fontsReady = true;
      start();
    });

    return () => {
      disposed = true;
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("click", click);
      document.documentElement.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", sync);
      reduce.removeEventListener("change", sync);
      reduce.removeEventListener("change", setHint);
      fine.removeEventListener("change", setHint);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      copyEl?.removeEventListener("animationend", measure);
      if (raf) cancelAnimationFrame(raf);
      if (pending) cancelAnimationFrame(pending);
      raf = pending = 0;
      g?.dispose();
      g = null;
    };
  }, []);

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 block size-full opacity-0 transition-opacity duration-700 ease-road data-[on='1']:opacity-100"
        />
        <canvas
          ref={flatRef}
          className="absolute inset-0 block size-full opacity-0 transition-opacity duration-700 ease-road data-[on='1']:opacity-100"
        />
      </div>
      {/* The feed's caption. Says what it is: a simulation, with its playback rate. */}
      <div
        ref={captionRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 font-mono text-meta text-ink-3 opacity-0 transition-opacity duration-700 ease-road data-[on='1']:opacity-100"
      >
        <p className="tabular text-ink-2">
          Cam 04, simulated feed <span ref={rateRef} className="text-ink-3" />
        </p>
        <p>
          <span ref={hintRef} />
        </p>
      </div>
    </>
  );
}
