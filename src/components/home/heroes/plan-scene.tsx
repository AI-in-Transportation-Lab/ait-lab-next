"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";
import { buildWorld, F, LANE, LANES, LEGEND_Y, OFF, ST, type Label } from "./plan-world";

/** A hotspot: a feature on the drawing, the research area that studies it, and where its tag sits on the flat plan. */
export type PlanPin = {
  feature: number;
  slug: string;
  spot: string;
  area: string;
  /** Shown on phones too (phones get three). */
  phone: boolean;
};

/** A lane legend for the end of the sequence: the four lanes carry the four research thrusts. */
export type PlanLane = { key: string; title: string };

const MAX_DPR = 2;
const DRAW_IN = 2.4; // seconds for the sheet to draw itself
const DEG = Math.PI / 180;

/** Tag offset from its feature on the flat plan (CSS px), per feature, desktop and phone. */
const PLAN_OFFSET: Record<number, { d: [number, number]; m: [number, number] }> = {
  [F.curve]: { d: [96, 10], m: [-70, -54] },
  [F.speed]: { d: [104, -6], m: [-80, -40] },
  [F.rail]: { d: [116, 30], m: [-96, -44] },
  [F.crosswalk]: { d: [-128, 34], m: [-56, 54] },
  [F.loops]: { d: [112, 40], m: [70, 60] },
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpLog = (a: number, b: number, t: number) => Math.exp(lerp(Math.log(a), Math.log(b), t));

type Key = { tx: number; ty: number; phi: number; psi: number; D: number; s: number };
const key = (): Key => ({ tx: 0, ty: 0, phi: 0, psi: 0, D: 1, s: 1 });

type Palette = {
  dark: boolean;
  bg: string;
  ink: string;
  ink2: string;
  ink3: string;
  line: string;
  lineStrong: string;
  paint: string;
  paintInk: string;
  mono: string;
  display: string;
};

function readPalette(): Palette {
  const root = document.documentElement;
  const cs = getComputedStyle(root);
  const v = (n: string) => cs.getPropertyValue(n).trim();
  return {
    dark: root.classList.contains("dark"),
    bg: v("--bg"),
    ink: v("--ink"),
    ink2: v("--ink-2"),
    ink3: v("--ink-3"),
    line: v("--line"),
    lineStrong: v("--line-strong"),
    paint: v("--paint"),
    paintInk: v("--paint-ink"),
    mono: v("--font-overpass-mono") || "ui-monospace, monospace",
    display: v("--font-barlow") || "sans-serif",
  };
}

/**
 * The plan hero's canvas and hotspot tags. It lives in the hero's sticky stage and reads the scroll position
 * of `#hero-sequence` (no scroll listener: one rAF loop runs while the stage is on screen and only repaints when
 * something changed). Progress drives one camera through three framings: the flat plan sheet, a tilted
 * perspective view where signals, gates and signs stand up and tags pin research areas to them, and a flat
 * close-up of the plain stretch under the sign bridge, turned a quarter so the road crosses the page and its
 * four lanes carry the four research thrusts that the next section opens with.
 */
export default function PlanScene({ pins, lanes }: { pins: PlanPin[]; lanes: PlanLane[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const layer = layerRef.current;
    const stage = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !layer || !stage || !ctx) return;
    const section = stage.closest<HTMLElement>("#hero-sequence");
    const copy = section?.querySelector<HTMLElement>("[data-plan-copy]") ?? null;

    const world = buildWorld();
    const { strokes, labels, anchors } = world;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const tags = Array.from(layer.querySelectorAll<HTMLElement>("[data-plan-pin]"));
    const tagW = new Float32Array(tags.length);
    const tagH = new Float32Array(tags.length);
    const tagX = new Float32Array(tags.length).fill(-1e4);
    const tagY = new Float32Array(tags.length).fill(-1e4);
    const tagA = new Float32Array(tags.length).fill(-1);
    const pinAnchor = pins.map((p) => anchors.find((a) => a.feature === p.feature) ?? anchors[0]);

    // Lane legends: built per viewport (their start lines up with the page gutter at the end framing).
    const legends: Label[] = [];
    for (let i = 0; i < lanes.length && i < 4; i++) {
      const base = { y: 0, dx: 0, dy: 1, align: "left" as const, feature: F.lane + i, at: 0, minPx: 0, maxPx: 1e9 };
      legends.push({ ...base, x: LANES[i], size: 1, text: String(i + 1).padStart(2, "0"), kind: "num" });
      legends.push({ ...base, x: LANES[i], size: 1, text: lanes[i].title, kind: "title" });
    }

    // Lane width notes for the end framing ("12'" per lane), placed in layout().
    const dims: Label[] = LANES.map((x) => ({ x, y: 0, dx: 0, dy: 1, size: 1, text: "12'", kind: "mono", align: "left", feature: F.none, at: 0, minPx: 0, maxPx: 1e9 }));
    let dimY = 0;
    let palette = readPalette();
    // Font strings, built when the palette is read so drawing allocates none.
    const fonts = { mono: "", num: "", title: "", note: "" };
    const setFonts = () => {
      fonts.mono = `400 10px ${palette.mono}`;
      fonts.num = `500 10px ${palette.mono}`;
      fonts.title = `600 10px ${palette.display}`;
      fonts.note = `400 11px ${palette.mono}`;
    };
    setFonts();
    let width = 0;
    let height = 0;
    let dpr = 1;
    let phone = false;
    const K0 = key();
    const K1 = key();
    const K2 = key();
    const cam = key();
    let fogCanvas: HTMLCanvasElement | null = null;

    // Derived camera, written by setCamera() and read by proj().
    let cx = 0;
    let cy = 0;
    let f = 1;
    let Cx = 0;
    let Cy = 0;
    let Cz = 0;
    let Fx = 0;
    let Fy = 0;
    let Fz = 0;
    let Rx = 0;
    let Ry = 0;
    let Ux = 0;
    let Uy = 0;
    let Uz = 0;
    let lift = 0;
    let horizon = -1e4;
    // proj() output.
    let ox = 0;
    let oy = 0;
    let oz = 0;
    const NEAR = 1.5;

    const setCamera = (k: Key) => {
      const sp = Math.sin(k.phi);
      const cp = Math.cos(k.phi);
      const hx = Math.sin(k.psi);
      const hy = Math.cos(k.psi);
      Fx = sp * hx;
      Fy = sp * hy;
      Fz = -cp;
      Rx = hy;
      Ry = -hx;
      Ux = cp * hx;
      Uy = cp * hy;
      Uz = sp;
      Cx = k.tx - k.D * Fx;
      Cy = k.ty - k.D * Fy;
      Cz = -k.D * Fz;
      f = k.s * k.D;
      cx = width / 2;
      cy = height / 2;
      horizon = k.phi > 0.02 ? cy - (f * cp) / sp : -1e4;
    };
    /** Camera space for a world point; returns false behind the near plane. */
    const toCam = (x: number, y: number, z: number) => {
      const vx = x - Cx;
      const vy = y - Cy;
      const vz = z * lift * 2.6 - Cz;
      ox = vx * Rx + vy * Ry;
      oy = vx * Ux + vy * Uy + vz * Uz;
      oz = vx * Fx + vy * Fy + vz * Fz;
      return oz > NEAR;
    };
    const proj = (x: number, y: number, z: number) => {
      if (!toCam(x, y, z)) return false;
      ox = cx + (f * ox) / oz;
      oy = cy - (f * oy) / oz;
      return true;
    };

    /* Framings ----------------------------------------------------------------------------------- */

    const layout = () => {
      phone = width < 640;
      const wide = width >= 1024;
      // K0: the flat plan sheet. The corridor sits right of the words on wide screens, under them on phones.
      K0.phi = 0;
      K0.psi = 0;
      K0.D = 4000;
      K0.s = height / (wide ? 410 : phone ? 360 : 400);
      const ax = wide ? 0.7 : phone ? 0.66 : 0.72;
      const ay = phone ? 0.74 : 0.7;
      K0.tx = -(ax * width - width / 2) / K0.s;
      K0.ty = 40 + (ay * height - height / 2) / K0.s;
      // K1: tilted, looking up the corridor a little east of north, horizon high on the screen.
      // K1: tilted, looking up the corridor a little east of north from a camera high enough that the far
      // end stays legible.
      K1.phi = (phone ? 54 : 52) * DEG;
      K1.psi = (phone ? -12 : -24) * DEG;
      K1.s = phone ? Math.min(6, width / 64) : Math.min(6.5, Math.max(4.5, width / 250));
      K1.D = phone ? 190 : 240;
      K1.tx = phone ? 6 : 14;
      K1.ty = phone ? 120 : 150;
      // K2: flat again, turned a quarter so north points right and the road crosses the screen near the bottom.
      K2.phi = 0;
      K2.psi = -90 * DEG;
      K2.D = 4000;
      const band = OFF.walk * 2 + 1.5;
      K2.s = (height * (phone ? 0.5 : 0.6)) / band;
      const padB = phone ? 28 : 40;
      // Screen y of the east sidewalk line is cy + s (x - tx).
      K2.tx = OFF.walk - (height - padB - height / 2) / K2.s;
      K2.ty = LEGEND_Y;
      // Legends start at the page gutter (the Container's left edge).
      const gutter = Math.max(0, (width - 1440) / 2) + (width >= 1024 ? 32 : width >= 640 ? 24 : 16);
      const startY = K2.ty + (gutter - width / 2) / K2.s;
      const laneEm = LANE * (phone ? 0.36 : 0.4);
      const numEm = laneEm;
      // Fit the longest title into the width: measure at 10 px and scale.
      ctx.font = `600 10px ${palette.display}`;
      let longest = 0;
      for (const l of legends) if (l.kind === "title") longest = Math.max(longest, ctx.measureText(l.text).width / 10);
      ctx.font = `500 10px ${palette.mono}`;
      const numW = ctx.measureText("00").width / 10;
      const gap = numEm * 0.9;
      const avail = (width - 2 * gutter - (phone ? 0 : 96)) / K2.s - numEm * numW - gap;
      const titleEm = Math.min(laneEm, avail / Math.max(1, longest));
      dimY = K2.ty + (width / 2 - gutter - (phone ? 40 : 64)) / K2.s;
      for (const d of dims) {
        d.y = dimY + 8 / K2.s;
        d.size = 11 / K2.s;
      }
      for (const l of legends) {
        l.y = l.kind === "num" ? startY : startY + numEm * numW + gap;
        l.size = l.kind === "num" ? numEm * 0.78 : titleEm;
      }
    };

    /* Drawing ------------------------------------------------------------------------------------ */

    const styleOf = (st: number, lit: boolean) => {
      const p = palette;
      if (lit) {
        ctx.strokeStyle = p.paintInk;
        ctx.globalAlpha = 1;
        ctx.lineWidth = st === ST.struct || st === ST.anno ? 2 : 1.75;
        return;
      }
      ctx.setLineDash([]);
      switch (st) {
        case ST.grid:
          ctx.strokeStyle = p.line;
          ctx.globalAlpha = 1;
          ctx.lineWidth = 1;
          break;
        case ST.sidewalk:
          ctx.strokeStyle = p.ink;
          ctx.globalAlpha = 0.28;
          ctx.lineWidth = 1;
          break;
        case ST.curb:
          ctx.strokeStyle = p.ink;
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = 1.5;
          break;
        case ST.edge:
          ctx.strokeStyle = p.ink;
          ctx.globalAlpha = 0.6;
          ctx.lineWidth = 1;
          break;
        case ST.lane:
          ctx.strokeStyle = p.ink;
          ctx.globalAlpha = 0.6;
          ctx.lineWidth = 1;
          break;
        case ST.center:
          ctx.strokeStyle = p.paintInk;
          ctx.globalAlpha = 0.9;
          ctx.lineWidth = 1;
          break;
        case ST.mark:
          ctx.strokeStyle = p.ink;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 1;
          break;
        case ST.rail:
          ctx.strokeStyle = p.ink2;
          ctx.globalAlpha = 0.9;
          ctx.lineWidth = 1.25;
          break;
        case ST.tie:
          ctx.strokeStyle = p.ink3;
          ctx.globalAlpha = 0.8;
          ctx.lineWidth = 1;
          break;
        case ST.anno:
          ctx.strokeStyle = p.ink3;
          ctx.globalAlpha = 0.9;
          ctx.lineWidth = 1;
          break;
        case ST.struct:
          ctx.strokeStyle = p.ink;
          ctx.globalAlpha = 0.9;
          ctx.lineWidth = 1.25;
          break;
      }
    };

    /** Adds one stroke to the current path, clipped at the near plane and cut at `limit` metres of length. */
    const pathStroke = (pts: Float32Array, len: Float32Array, limit: number) => {
      const n = pts.length / 3;
      let pIn = toCam(pts[0], pts[1], pts[2]);
      let px = ox;
      let py = oy;
      let pz = oz;
      if (pIn) ctx.moveTo(cx + (f * px) / pz, cy - (f * py) / pz);
      for (let i = 1; i < n; i++) {
        let x = pts[i * 3];
        let y = pts[i * 3 + 1];
        let z = pts[i * 3 + 2];
        let stop = false;
        if (len[i] > limit) {
          const t = (limit - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1]);
          x = pts[i * 3 - 3] + (x - pts[i * 3 - 3]) * t;
          y = pts[i * 3 - 2] + (y - pts[i * 3 - 2]) * t;
          z = pts[i * 3 - 1] + (z - pts[i * 3 - 1]) * t;
          stop = true;
        }
        const cIn = toCam(x, y, z);
        const qx = ox;
        const qy = oy;
        const qz = oz;
        if (pIn && cIn) {
          ctx.lineTo(cx + (f * qx) / qz, cy - (f * qy) / qz);
        } else if (pIn !== cIn) {
          // Crosses the near plane: cut at it.
          const t = (NEAR - pz) / (qz - pz);
          const ix = px + (qx - px) * t;
          const iy = py + (qy - py) * t;
          const sx = cx + (f * ix) / NEAR;
          const sy = cy - (f * iy) / NEAR;
          if (pIn) ctx.lineTo(sx, sy);
          else {
            ctx.moveTo(sx, sy);
            ctx.lineTo(cx + (f * qx) / qz, cy - (f * qy) / qz);
          }
        }
        pIn = cIn;
        px = qx;
        py = qy;
        pz = qz;
        if (stop) break;
      }
    };

    const drawLabel = (l: Label, alpha: number, color: string, font: string, middle = false) => {
      if (!proj(l.x, l.y, 0)) return;
      const x0 = ox;
      const y0 = oy;
      if (!proj(l.x + l.dx, l.y + l.dy, 0)) return;
      const ax = ox - x0;
      const ay = oy - y0;
      // "Up" for the text is the left normal of its direction.
      if (!proj(l.x - l.dy, l.y + l.dx, 0)) return;
      const bx = x0 - ox;
      const by = y0 - oy;
      const hpx = Math.hypot(bx, by) * l.size;
      let a = alpha;
      if (hpx < l.minPx) a *= clamp01((hpx - l.minPx * 0.6) / (l.minPx * 0.4));
      else if (hpx > l.maxPx) a *= clamp01(1 - (hpx - l.maxPx) / (l.maxPx * 0.35));
      // Text squashed by the tilt reads badly: fade it as its two axes lose their right angle or ratio.
      const cross = Math.abs(ax * by - ay * bx) / Math.max(1e-6, Math.hypot(ax, ay) * Math.hypot(bx, by));
      a *= clamp01((cross - 0.35) / 0.4);
      if (a < 0.02) return;
      const k = l.size / 10;
      ctx.setTransform(dpr * ax * k, dpr * ay * k, dpr * bx * k, dpr * by * k, dpr * x0, dpr * y0);
      ctx.globalAlpha = a;
      ctx.fillStyle = color;
      ctx.font = font;
      ctx.textAlign = l.align;
      ctx.textBaseline = "alphabetic";
      // Centred on the anchor by cap height (about 0.7 em in both faces), so numerals and titles line up.
      ctx.fillText(l.text, 0, middle ? 3.5 : 0);
    };

    const ensureFog = () => {
      if (fogCanvas) return fogCanvas;
      const c = document.createElement("canvas");
      c.width = 1;
      c.height = 256;
      const g = c.getContext("2d");
      if (g) {
        // Solid page colour, then an alpha ramp cut into it, so the fade never shifts hue.
        g.fillStyle = palette.bg;
        g.fillRect(0, 0, 1, 256);
        const grad = g.createLinearGradient(0, 0, 0, 256);
        grad.addColorStop(0, "rgba(0,0,0,1)");
        grad.addColorStop(0.35, "rgba(0,0,0,1)");
        grad.addColorStop(1, "rgba(0,0,0,0)");
        g.globalCompositeOperation = "destination-in";
        g.fillStyle = grad;
        g.fillRect(0, 0, 1, 256);
      }
      fogCanvas = c;
      return c;
    };

    /* State -------------------------------------------------------------------------------------- */

    let progress = 0; // damped scroll progress
    let target = 0;
    let started = 0; // draw-in start time
    let drawT = 0; // draw-in 0..1
    let raf = 0;
    let last = 0;
    let onScreen = true;
    let dirty = true;
    let lit = -1;
    let tagHover = -1;
    const pointer = { x: -1e4, y: -1e4, active: false, tapUntil: 0 };

    const readTarget = () => {
      if (!section || reduce.matches) return 0;
      const r = section.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      return span > 40 ? clamp01(-r.top / span) : 0;
    };

    const frameState = () => {
      const p = progress;
      const a = smooth(0.03, 0.46, p);
      const b = smooth(0.56, 0.96, p);
      cam.tx = lerp(lerp(K0.tx, K1.tx, a), K2.tx, b);
      cam.ty = lerp(lerp(K0.ty, K1.ty, a), K2.ty, b);
      cam.phi = lerp(lerp(K0.phi, K1.phi, a), K2.phi, b);
      cam.psi = lerp(lerp(K0.psi, K1.psi, a), K2.psi, b);
      // Distance and scale in log space: the camera drops from far overhead and climbs back out.
      cam.D = lerpLog(lerpLog(K0.D, K1.D, a), K2.D, b);
      cam.s = lerpLog(lerpLog(K0.s, K1.s, a), K2.s, b);
      lift = smooth(0.08, 0.4, p) * (1 - smooth(0.6, 0.85, p));
      setCamera(cam);
      return a;
    };

    const paint = () => {
      dirty = false;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (width === 0) return;
      const a = frameState();
      const p = progress;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Linework, batched by style.
      const ease = 1 - Math.pow(1 - drawT, 3);
      const gridFade = 1 - smooth(0.7, 0.95, p);
      let st = -1;
      let open = false;
      for (let i = 0; i < strokes.length; i++) {
        const s = strokes[i];
        const local = clamp01((ease * 1.25 - s.at) / 0.4);
        if (local <= 0) continue;
        if (s.style !== st) {
          if (open) ctx.stroke();
          st = s.style;
          styleOf(st, false);
          if (st === ST.grid) ctx.globalAlpha = gridFade;
          ctx.beginPath();
          open = true;
        }
        pathStroke(s.pts, s.len, local >= 1 ? 1e9 : s.total * local);
      }
      if (open) ctx.stroke();

      // The hovered feature, over the rest.
      const litFeature = lit >= 0 && lit < F.lane ? lit : -1;
      if (litFeature >= 0) {
        styleOf(0, true);
        ctx.beginPath();
        for (let i = 0; i < strokes.length; i++) if (strokes[i].feature === litFeature) pathStroke(strokes[i].pts, strokes[i].len, 1e9);
        ctx.stroke();
      }

      // Hotspot stems: from the foot of each feature up to its tag.
      const tagAlpha = reduce.matches ? 1 : smooth(0.14, 0.3, p) * (1 - smooth(0.5, 0.6, p));
      ctx.lineWidth = 1;
      for (let i = 0; i < tags.length; i++) {
        const show = tagA[i] > 0.01;
        if (!show) continue;
        const an = pinAnchor[i];
        if (!proj(an.gx, an.gy, 0)) continue;
        const gx = ox;
        const gy = oy;
        const on = pins[i].feature === lit;
        ctx.globalAlpha = tagA[i];
        ctx.strokeStyle = on ? palette.paintInk : palette.ink2;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(tagX[i] + tagW[i] / 2, tagY[i] + tagH[i]);
        ctx.stroke();
        ctx.fillStyle = on ? palette.paint : palette.bg;
        ctx.beginPath();
        ctx.arc(gx, gy, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Ground text.
      const planText = 1 - smooth(0.62, 0.8, p);
      const drawAlpha = (at: number) => clamp01((ease * 1.25 - at - 0.15) / 0.3);
      for (const l of labels) {
        const al = drawAlpha(l.at) * (l.at >= 0.9 ? smooth(0.8, 0.95, p) : planText);
        if (al <= 0) continue;
        const on = l.feature >= 0 && l.feature === lit;
        drawLabel(l, al, on ? palette.paintInk : palette.ink3, fonts.mono);
      }
      const legendA = reduce.matches ? 0 : smooth(0.82, 0.97, p);
      if (legendA > 0) {
        for (const l of legends) {
          const on = l.feature === lit;
          if (l.kind === "num") drawLabel(l, legendA, palette.paintInk, fonts.num, true);
          else drawLabel(l, legendA, on ? palette.paintInk : palette.ink, fonts.title, true);
        }
        // Lane widths, dimensioned across the road near the right edge (no room on phones).
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (!phone) {
        ctx.globalAlpha = legendA;
        ctx.strokeStyle = palette.ink3;
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (proj(-OFF.edge, dimY, 0)) {
          const ax = ox;
          const ay = oy;
          if (proj(OFF.edge, dimY, 0)) {
            ctx.moveTo(ax, ay);
            ctx.lineTo(ox, oy);
          }
        }
        for (let i = -2; i <= 2; i++) {
          if (!proj(i * LANE, dimY, 0)) continue;
          ctx.moveTo(ox - 4, oy + 4);
          ctx.lineTo(ox + 4, oy - 4);
        }
        ctx.stroke();
        for (const l of dims) drawLabel(l, legendA, palette.ink3, fonts.mono, true);
        }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Distance fades into the page colour toward the horizon.
      if (horizon > -1e3 && a > 0) {
        const fog = ensureFog();
        const depth = height * 0.34;
        ctx.globalAlpha = 1;
        ctx.fillStyle = palette.bg;
        if (horizon > 0) ctx.fillRect(0, 0, width, horizon + 1);
        ctx.drawImage(fog, 0, Math.max(-depth, horizon - depth * 0.15), width, depth);
      }

      // Sheet furniture, screen-anchored at the page gutter: a north arrow that turns with the view and a
      // scale bar, both only while the view is flat. Phones keep them for the opening sheet only.
      const narrow = width < 1024;
      const flat = 1 - smooth(0.04, 0.16, p) + (narrow ? 0 : smooth(0.9, 0.99, p));
      if (flat > 0.01 && drawT > 0.3) {
        const fa = Math.min(1, flat) * clamp01((drawT - 0.3) / 0.4);
        const left = Math.max(0, (width - 1440) / 2) + (width >= 1024 ? 32 : width >= 640 ? 24 : 16);
        const nx = left + 14;
        const ny = narrow ? height - 46 : 65 + 52;
        ctx.globalAlpha = fa;
        ctx.strokeStyle = palette.ink2;
        ctx.fillStyle = palette.ink2;
        ctx.lineWidth = 1.25;
        ctx.save();
        ctx.translate(nx, ny);
        ctx.rotate(-cam.psi);
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.lineTo(5, 6);
        ctx.lineTo(0, 2);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.lineTo(-5, 6);
        ctx.lineTo(0, 2);
        ctx.closePath();
        ctx.stroke();
        ctx.font = fonts.note;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("N", 0, -27);
        ctx.restore();
        // A round length (feet) that makes a bar of 70 to 180 px at the current scale, in two halves.
        let ft = 10;
        for (const c of [10, 20, 50, 100, 200, 500]) if (c * 0.3048 * cam.s <= 180) ft = c;
        const len = ft * 0.3048 * cam.s;
        const x0 = nx + 34;
        const x1 = x0 + len;
        const y = ny + 2;
        ctx.beginPath();
        ctx.moveTo(x0, y - 4);
        ctx.lineTo(x0, y + 4);
        ctx.moveTo(x0 + len / 2, y - 3);
        ctx.lineTo(x0 + len / 2, y + 3);
        ctx.moveTo(x1, y - 4);
        ctx.lineTo(x1, y + 4);
        ctx.moveTo(x0, y);
        ctx.lineTo(x1, y);
        ctx.stroke();
        ctx.fillRect(x0, y - 2, len / 2, 4);
        ctx.font = fonts.note;
        ctx.fillStyle = palette.ink3;
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        ctx.fillText("0", x0 - 3, y + 20);
        ctx.textAlign = "right";
        ctx.fillText(`${ft} ft`, x1 + 3, y + 20);
      }

      // Reduced motion (or a short section): the sheet fades into the page at the bottom.
      if (reduce.matches) {
        const fog = ensureFog();
        const depth = height * 0.26;
        ctx.globalAlpha = 1;
        ctx.save();
        ctx.translate(0, height);
        ctx.scale(1, -1);
        ctx.drawImage(fog, 0, -depth * 0.05, width, depth);
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      // Tags follow their features.
      placeTags(tagAlpha);
      if (canvas.dataset.on !== "1") {
        canvas.dataset.on = "1";
        layer.dataset.on = "1";
      }
    };

    const placeTags = (alpha: number) => {
      // Tags never sit on the words: the copy block scrolls, so read where it is now.
      const sr = stage.getBoundingClientRect();
      const cr = copy?.getBoundingClientRect();
      const cl = cr ? cr.left - sr.left - 12 : 0;
      const ct = cr ? cr.top - sr.top - 12 : 0;
      const cR = cr ? cr.right - sr.left + 12 : -1;
      const cB = cr ? cr.bottom - sr.top + 12 : -1;
      const lifted = reduce.matches ? 0 : smooth(0.1, 0.4, progress);
      for (let i = 0; i < tags.length; i++) {
        const el = tags[i];
        const visible = !(phone && !pins[i].phone);
        const an = pinAnchor[i];
        let a = visible ? alpha : 0;
        let x = -1e4;
        let y = -1e4;
        if (a > 0 && proj(an.gx, an.gy, 0)) {
          const gx = ox;
          const gy = oy;
          const off = PLAN_OFFSET[pins[i].feature] ?? { d: [80, 0], m: [60, 0] };
          const [dx, dy] = phone ? off.m : off.d;
          const flatX = gx + dx - tagW[i] / 2;
          const flatY = gy + dy - tagH[i] / 2;
          let upX = flatX;
          let upY = flatY;
          if (proj(an.gx, an.gy, an.top)) {
            upX = ox - tagW[i] / 2;
            upY = oy - tagH[i] - 14 - 30 * lifted;
          }
          x = lerp(flatX, upX, lifted);
          y = lerp(flatY, upY, lifted);
          x = Math.max(8, Math.min(width - tagW[i] - 8, x));
          if (y < 72 || y > height - tagH[i] - 8 || y < horizon) a = 0;
          if (x < cR && x + tagW[i] > cl && y < cB && y + tagH[i] > ct) a = 0;
        } else a = 0;
        tagX[i] = x;
        tagY[i] = y;
        if (Math.abs(a - tagA[i]) > 0.005 || a > 0) {
          tagA[i] = a;
          el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
          el.style.opacity = a.toFixed(3);
          el.dataset.shown = a > 0.3 ? "true" : "false";
        }
      }
    };

    /* Pointer ----------------------------------------------------------------------------------- */

    const pick = () => {
      let next = tagHover;
      if (next < 0 && pointer.active) {
        let best = 44;
        for (let i = 0; i < tags.length; i++) {
          if (tagA[i] < 0.3) continue;
          const an = pinAnchor[i];
          if (!proj(an.gx, an.gy, 0)) continue;
          const d = Math.hypot(pointer.x - ox, pointer.y - oy);
          if (d < best) {
            best = d;
            next = pins[i].feature;
          }
        }
        // At the end framing the lanes answer the pointer.
        if (next < 0 && !reduce.matches && progress > 0.9) {
          for (let i = 0; i < 4; i++) {
            if (!proj(LANES[i], cam.ty, 0)) continue;
            if (Math.abs(pointer.y - oy) < (LANE * cam.s) / 2) next = F.lane + i;
          }
        }
      }
      if (next !== lit) {
        lit = next;
        stage.style.cursor = lit >= F.lane ? "pointer" : "";
        for (let i = 0; i < tags.length; i++) tags[i].dataset.lit = pins[i].feature === lit ? "true" : "false";
        dirty = true;
        if (!raf) paint();
      }
    };

    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      const inside = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= r.width && pointer.y <= r.height;
      if (e.pointerType === "mouse") pointer.active = inside;
      else if (e.type === "pointerdown" && inside) {
        pointer.active = true;
        pointer.tapUntil = performance.now() + 1400;
      }
      pick();
    };
    // At the end framing a lane is a way into its thrust in the next section.
    const click = (e: MouseEvent) => {
      if (lit < F.lane || !pointer.active) return;
      const t = e.target as Element | null;
      if (t?.closest("a, button, input, select, textarea")) return;
      const lane = lanes[lit - F.lane];
      const el = lane && document.getElementById(`thrust-${lane.key}`);
      if (!el) return;
      el.scrollIntoView({ behavior: reduce.matches ? "auto" : "smooth", block: "start" });
    };
    const leave = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.active = false;
      pick();
    };
    const tagEnter = (i: number) => () => {
      tagHover = pins[i].feature;
      pick();
    };
    const tagLeave = () => {
      tagHover = -1;
      pick();
    };
    const enters = tags.map((t, i) => {
      const fn = tagEnter(i);
      t.addEventListener("pointerenter", fn);
      t.addEventListener("pointerleave", tagLeave);
      t.addEventListener("focus", fn);
      t.addEventListener("blur", tagLeave);
      return fn;
    });

    /* Loop -------------------------------------------------------------------------------------- */

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      if (!started) started = now;
      const t = clamp01((now - started) / 1000 / DRAW_IN);
      if (t !== drawT) {
        drawT = t;
        dirty = true;
      }
      target = readTarget();
      const next = progress + (target - progress) * (1 - Math.exp(-dt * 9));
      const settled = Math.abs(target - next) < 0.0004 ? target : next;
      if (settled !== progress) {
        progress = settled;
        dirty = true;
      }
      if (pointer.tapUntil && now > pointer.tapUntil) {
        pointer.tapUntil = 0;
        pointer.active = false;
        pick();
      }
      if (dirty) {
        paint();
        pick();
      }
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
      if (reduce.matches) {
        progress = 0;
        drawT = 1;
        paint();
      }
    };

    const measureTags = () => {
      for (let i = 0; i < tags.length; i++) {
        tagW[i] = tags[i].offsetWidth;
        tagH[i] = tags[i].offsetHeight;
      }
    };

    const resize = () => {
      const r = stage.getBoundingClientRect();
      width = Math.round(r.width);
      height = Math.round(r.height);
      dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      measureTags();
      layout();
      progress = readTarget();
      dirty = true;
      if (!raf) {
        sync();
        if (!raf) paint();
      }
    };

    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    const io = new IntersectionObserver(
      ([e]) => {
        onScreen = e.isIntersecting;
        sync();
      },
      { threshold: 0 },
    );
    io.observe(stage);
    const mo = new MutationObserver(() => {
      palette = readPalette();
      setFonts();
      fogCanvas = null;
      dirty = true;
      if (!raf) paint();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    window.addEventListener("click", click);
    document.documentElement.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", sync);
    void document.fonts?.ready.then(() => {
      palette = readPalette();
      setFonts();
      measureTags();
      layout();
      dirty = true;
      if (!raf) paint();
    });
    resize();

    return () => {
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      window.removeEventListener("click", click);
      document.documentElement.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", sync);
      reduce.removeEventListener("change", sync);
      tags.forEach((t, i) => {
        t.removeEventListener("pointerenter", enters[i]);
        t.removeEventListener("pointerleave", tagLeave);
        t.removeEventListener("focus", enters[i]);
        t.removeEventListener("blur", tagLeave);
      });
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
  }, [pins, lanes]);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 block opacity-0 transition-opacity duration-500 ease-road data-[on='1']:opacity-100"
      />
      <div
        ref={layerRef}
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 ease-road data-[on='1']:opacity-100"
      >
        {pins.map((p) => (
          <Link
            key={p.slug}
            href={`/research#${p.slug}`}
            data-plan-pin=""
            data-shown="false"
            tabIndex={-1}
            aria-hidden="true"
            style={{ opacity: 0 }}
            className={cn(
              "group/pin absolute top-0 left-0 flex min-h-11 flex-col justify-center rounded border border-line-strong bg-bg px-2.5 py-1.5",
              "pointer-events-auto transition-[background-color,border-color] duration-150 ease-road",
              "hover:bg-raised data-[lit=true]:border-paint-ink data-[shown=false]:pointer-events-none data-[shown=false]:invisible",
            )}
          >
            <span
              className={cn(
                "font-mono text-meta whitespace-nowrap text-ink",
                "underline decoration-transparent decoration-2 underline-offset-4 transition-[text-decoration-color] duration-150 ease-road",
                "group-data-[lit=true]/pin:decoration-paint-ink group-hover/pin:[text-decoration-style:dashed]",
              )}
            >
              {p.spot}
            </span>
            <span className="mt-0.5 flex items-center gap-1 text-small whitespace-nowrap text-ink-3 group-hover/pin:text-ink-2">
              {p.area}
              <ArrowRight size={12} weight="bold" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
