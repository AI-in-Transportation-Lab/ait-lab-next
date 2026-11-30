/**
 * Glyph atlas and the still 2D fallback for the ASCII camera hero. Without WebGL2 the same highway is
 * painted with polygons on a small 2D canvas (painter's order, clipped at the near plane), then each cell
 * picks its glyph with the same rules as the cell shader in `ascii-gl.ts`, and the glyphs are drawn once.
 */
import { ATLAS_COUNT, ATLAS_FIRST } from "./ascii-gl";
import { FOG, KIND, buildStatic, vehicleQuads, type Camera, type QuadSink, type Traffic } from "./ascii-world";

/* ------------------------------------------------------------------------------------------------ */
/* Font and atlas                                                                                   */
/* ------------------------------------------------------------------------------------------------ */

/** The site's mono family, as next/font names it (with its metric-matched fallback). */
export function monoFamily() {
  const v = getComputedStyle(document.body).getPropertyValue("--font-overpass-mono").trim();
  return v ? `${v}, ui-monospace, monospace` : "ui-monospace, monospace";
}

/** Device-px cell for a font size in device px: the mono advance by 1.25 lines, both even. */
export function cellFor(family: string, fontDev: number) {
  const c = document.createElement("canvas").getContext("2d");
  let adv = fontDev * 0.62;
  if (c) {
    c.font = `400 ${fontDev}px ${family}`;
    adv = c.measureText("M").width || adv;
  }
  const even = (n: number) => Math.max(2, 2 * Math.round(n / 2));
  return { w: even(adv), h: even(fontDev * 1.25) };
}

/** One row of ATLAS_COUNT glyphs (codes 32 to 126), each centred in a cw by ch cell; alpha only. */
export function buildAtlas(family: string, fontDev: number, cw: number, ch: number) {
  const canvas = document.createElement("canvas");
  canvas.width = cw * ATLAS_COUNT;
  canvas.height = ch;
  const out = new Uint8Array(cw * ATLAS_COUNT * ch);
  const x = canvas.getContext("2d", { willReadFrequently: true });
  if (!x) return out;
  x.font = `400 ${fontDev}px ${family}`;
  x.textAlign = "center";
  x.textBaseline = "alphabetic";
  x.fillStyle = "white";
  // Sit the baseline so cap height and descenders both fit the cell.
  const m = x.measureText("Hg");
  const asc = m.actualBoundingBoxAscent || fontDev * 0.7;
  const desc = m.actualBoundingBoxDescent || fontDev * 0.2;
  const base = Math.round((ch - (asc + desc)) / 2 + asc);
  for (let i = 0; i < ATLAS_COUNT; i++) x.fillText(String.fromCharCode(ATLAS_FIRST + i), i * cw + cw / 2, base);
  const px = x.getImageData(0, 0, canvas.width, ch).data;
  for (let i = 0; i < out.length; i++) out[i] = px[i * 4 + 3];
  return out;
}

/* ------------------------------------------------------------------------------------------------ */
/* Glyph choice, mirrored from the cell shader                                                      */
/* ------------------------------------------------------------------------------------------------ */

const RAMP = " .:;=+*#%@";

/** From 25 samples (5 by 5 over a cell), the glyph and its tone, as the shader does. */
export function pickGlyph(s: Float32Array, aspect: number): [string, number] {
  let mean = 0;
  let lo = 1;
  let hi = 0;
  for (let i = 0; i < 25; i++) {
    mean += s[i];
    lo = Math.min(lo, s[i]);
    hi = Math.max(hi, s[i]);
  }
  mean /= 25;
  let jxx = 0;
  let jyy = 0;
  let jxy = 0;
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 4; i++) {
      const a = s[j * 5 + i], b = s[j * 5 + i + 1], c = s[j * 5 + i + 5], d = s[j * 5 + i + 6];
      const gx = (b + d - a - c) * 0.5;
      const gy = (c + d - a - b) * 0.5 * aspect;
      jxx += gx * gx;
      jyy += gy * gy;
      jxy += gx * gy;
    }
  }
  let wy = 0;
  let ws = 0;
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < 5; i++) {
      const v = Math.max(0, s[j * 5 + i] - lo);
      wy += v * j;
      ws += v;
    }
  }
  const energy = jxx + jyy;
  const coh = Math.sqrt((jxx - jyy) ** 2 + 4 * jxy * jxy) / Math.max(energy, 1e-6);
  if (hi - lo > 0.09 && coh > 0.55 && energy > 0.004) {
    const phi = 0.5 * Math.atan2(2 * jxy, jxx - jyy);
    const deg = (((phi + Math.PI / 2) % Math.PI) + Math.PI) % Math.PI * (180 / Math.PI);
    let g = "/";
    if (deg < 22.5 || deg >= 157.5) g = (ws > 1e-5 ? wy / ws / 4 : 0.5) > 0.68 ? "_" : "-";
    else if (deg < 67.5) g = "\\";
    else if (deg < 112.5) g = "|";
    return [g, Math.min(1, Math.max(0.35, hi * 1.5 + 0.2))];
  }
  const v = Math.pow(Math.min(1, Math.max(0, (mean - 0.035) * 2.6)), 0.85);
  return [RAMP[Math.min(9, Math.floor(v * 10))], 0.45 + 0.55 * v];
}

/* ------------------------------------------------------------------------------------------------ */
/* 2D fallback                                                                                      */
/* ------------------------------------------------------------------------------------------------ */

type Poly = { pts: number[]; depth: number; shade: number; kind: number; ground: boolean };

class ListSink implements QuadSink {
  list: { c: number[]; shade: number; kind: number }[] = [];
  quad(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    dx: number, dy: number, dz: number,
    shade: number, kind: number,
  ) {
    this.list.push({ c: [ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz], shade, kind });
  }
}

/** Clip-space polygon (x, y, w per point), clipped to w >= near, then to CSS px. */
function projectPoly(cam: Camera, c: number[], sx: number, sy: number): { pts: number[]; depth: number } | null {
  const m = cam.vp;
  const clip: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const x = c[i * 3], y = c[i * 3 + 1], z = c[i * 3 + 2];
    clip.push([
      m[0] * x + m[4] * y + m[8] * z + m[12],
      m[1] * x + m[5] * y + m[9] * z + m[13],
      m[3] * x + m[7] * y + m[11] * z + m[15],
    ]);
  }
  const near = cam.near;
  const out: number[][] = [];
  for (let i = 0; i < clip.length; i++) {
    const a = clip[i];
    const b = clip[(i + 1) % clip.length];
    const ain = a[2] >= near;
    const bin = b[2] >= near;
    if (ain) out.push(a);
    if (ain !== bin) {
      const t = (near - a[2]) / (b[2] - a[2]);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, near]);
    }
  }
  if (out.length < 3) return null;
  const pts: number[] = [];
  let depth = 0;
  for (const p of out) {
    pts.push((p[0] / p[2] * 0.5 + 0.5) * cam.w * sx, (0.5 - (p[1] / p[2]) * 0.5) * cam.h * sy);
    depth += p[2];
  }
  return { pts, depth: depth / out.length };
}

export type FallbackLook = {
  ink: string;
  accent: string;
  /** 0 to 1: may a glyph go at this CSS point (words, top and bottom). */
  mask: (x: number, y: number) => number;
};

/**
 * Draw the still ASCII frame on a 2D context sized cam.w by cam.h CSS px (any DPR transform already
 * applied by the caller). `lights` is the same (x, y, r, strength) list the shader takes.
 */
export function drawFallback(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  traffic: Traffic,
  lights: Float32Array,
  lightCount: number,
  cell: { w: number; h: number; font: number },
  family: string,
  look: FallbackLook,
) {
  const scale = 0.5;
  const W = Math.max(1, Math.round(cam.w * scale));
  const H = Math.max(1, Math.round(cam.h * scale));
  const off = document.createElement("canvas");
  off.width = W;
  off.height = H;
  const o = off.getContext("2d", { willReadFrequently: true });
  if (!o) return;
  o.fillStyle = "black";
  o.fillRect(0, 0, W, H);

  const ground = new ListSink();
  const objects = new ListSink();
  buildStatic(objects, ground);
  for (let i = 0; i < traffic.n; i++) vehicleQuads(objects, traffic, i);

  const polys: Poly[] = [];
  const add = (q: { c: number[]; shade: number; kind: number }, isGround: boolean) => {
    const p = projectPoly(cam, q.c, scale, scale);
    if (p) polys.push({ ...p, shade: q.shade, kind: q.kind, ground: isGround });
  };
  for (const q of ground.list) add(q, true);
  const objs: Poly[] = [];
  for (const q of objects.list) {
    const p = projectPoly(cam, q.c, scale, scale);
    if (p) objs.push({ ...p, shade: q.shade, kind: q.kind, ground: false });
  }
  objs.sort((a, b) => b.depth - a.depth);
  for (const p of [...polys, ...objs]) {
    let l = p.kind === KIND.grass ? 0.015 : p.shade;
    if (p.kind === KIND.road) l += 0.05;
    l *= Math.exp(-p.depth / (p.kind === KIND.lamp ? FOG * 3 : FOG));
    const g = Math.round(Math.min(1, l) * 255);
    o.fillStyle = `rgb(${g},${g},${g})`;
    o.beginPath();
    o.moveTo(p.pts[0], p.pts[1]);
    for (let i = 2; i < p.pts.length; i += 2) o.lineTo(p.pts[i], p.pts[i + 1]);
    o.closePath();
    o.fill();
  }
  const px = o.getImageData(0, 0, W, H).data;
  const lumAt = (x: number, y: number) => {
    const ix = Math.min(W - 1, Math.max(0, Math.round(x * scale)));
    const iy = Math.min(H - 1, Math.max(0, Math.round(y * scale)));
    return px[(iy * W + ix) * 4] / 255;
  };

  const s = new Float32Array(25);
  const cols = Math.ceil(cam.w / cell.w);
  const rows = Math.ceil(cam.h / cell.h);
  ctx.font = `400 ${cell.font}px ${family}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = c * cell.w;
      const y0 = r * cell.h;
      const mx = x0 + cell.w / 2;
      const my = y0 + cell.h / 2;
      const m = look.mask(mx, my);
      const h = Math.abs(Math.sin(c * 12.9898 + r * 78.233) * 43758.5453) % 1;
      if (h >= m * m * (3 - 2 * m)) continue;
      let e = 0;
      for (let i = 0; i < lightCount; i++) {
        const rx = Math.max(lights[i * 4 + 2], cell.w * 0.5);
        const ry = Math.max(lights[i * 4 + 2], cell.h * 0.5);
        const d = Math.hypot((mx - lights[i * 4]) / rx, (my - lights[i * 4 + 1]) / ry);
        const t = Math.min(1, Math.max(0, (d - 0.55) / 0.6));
        e = Math.max(e, lights[i * 4 + 3] * (1 - t * t * (3 - 2 * t)));
      }
      let g: string;
      let tone: number;
      let accent = false;
      if (e > 0.22) {
        g = e > 0.78 ? "O" : e > 0.5 ? "o" : ".";
        tone = 1;
        accent = true;
      } else {
        for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) s[j * 5 + i] = lumAt(x0 + (cell.w * i) / 4, y0 + (cell.h * j) / 4);
        [g, tone] = pickGlyph(s, cell.w / cell.h);
      }
      if (g === " ") continue;
      ctx.globalAlpha = tone;
      ctx.fillStyle = accent ? look.accent : look.ink;
      ctx.fillText(g, mx, my);
    }
  }
  ctx.globalAlpha = 1;
}
