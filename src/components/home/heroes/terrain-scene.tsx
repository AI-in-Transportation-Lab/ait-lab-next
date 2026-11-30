"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";
import { buildTerrain, contours, HALF, GRID, KIND, KIND_NAME, sampleField, type PinKey, type Terrain } from "./terrain-field";
import {
  invert,
  LEVELS,
  MAX_RECTS,
  MAX_RIPPLES,
  multiply,
  orbit,
  perspective,
  program,
  ROAD_FS,
  ROAD_VS,
  SURFACE_FS,
  SURFACE_VS,
  transform,
} from "./terrain-gl";

/** A label pinned to a spot in the network, linking to the research area that studies that kind of place. */
export type TerrainPin = { key: PinKey; spot: string; slug: string; area: string };

const MAX_DPR = 2;
const FOV = (30 * Math.PI) / 180;
/** Steepest camera tilt from plan view, wide screens and phones. */
const TILT_MAX = (54 * Math.PI) / 180;
const TILT_MAX_SM = (48 * Math.PI) / 180;
/** Tilt (share of the maximum) the camera settles at after the intro, and the still frame's tilt. */
const TILT_REST = 0.34;
const TILT_STILL = 0.75;
/** World units of lift at height 1. */
const RELIEF = 0.38;
/** Base heading of the view, and its slow idle sway. */
const YAW = -0.1;
const SWAY = 0.018;
const INTRO = 2.6; // seconds

type Rgb = [number, number, number];
type Colors = { ink: Rgb; accent: Rgb; light: boolean };

let probeCtx: CanvasRenderingContext2D | null = null;
/** Any CSS colour to 0..1 RGB, by painting one pixel. */
function toRgb(value: string, fallback: Rgb): Rgb {
  if (!value) return fallback;
  if (!probeCtx) {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    probeCtx = c.getContext("2d", { willReadFrequently: true });
  }
  if (!probeCtx) return fallback;
  probeCtx.clearRect(0, 0, 1, 1);
  probeCtx.fillStyle = "#000";
  probeCtx.fillStyle = value;
  probeCtx.fillRect(0, 0, 1, 1);
  const [r, g, b] = probeCtx.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}

function readColors(): Colors {
  const root = document.documentElement;
  const cs = getComputedStyle(root);
  const light = !root.classList.contains("dark");
  const v = (n: string) => cs.getPropertyValue(n).trim();
  const ink = toRgb(v("--ink"), light ? [0.06, 0.07, 0.07] : [0.95, 0.95, 0.93]);
  const paint = toRgb(v("--paint"), [1, 0.78, 0.17]);
  const paintInk = toRgb(v("--paint-ink"), paint);
  // By day the yellow fill is too pale for hairlines on the light page, and the accent ink alone reads
  // brown, so lines take the midpoint: a deep sign yellow that still holds contrast.
  const accent: Rgb = light ? [(paint[0] + paintInk[0]) / 2, (paint[1] + paintInk[1]) / 2, (paint[2] + paintInk[2]) / 2] : paint;
  return { ink, accent, light };
}

/** The boxes the words cover (lines of text, and buttons), relative to `origin`. */
function textBoxes(el: Element, origin: DOMRect, out: Float32Array) {
  let n = 0;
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

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

type Uniforms = Record<string, WebGLUniformLocation | null>;
const NAMES = [
  "uH",
  "uHalf",
  "uRip",
  "uTime",
  "uMVP",
  "uShift",
  "uAmp",
  "uSize",
  "uDpr",
  "uRects",
  "uRectCount",
  "uClear",
  "uFade",
  "uFog",
  "uPointer",
  "uInk",
  "uAccent",
  "uProbe",
  "uLevels",
  "uLift",
] as const;

/**
 * The terrain hero's scene: a road network seen from above, over a surface drawn only as contour lines.
 * The camera starts in plan view and leans back into an oblique view as the intro plays and as the hero
 * scrolls, so the contours rise into relief; as the hero leaves, it settles back to plan view and the
 * contours flatten and thin out, level by level, into the page. The pointer is a probe: contours near it
 * brighten, the contour level under it lights up across the whole map, and a crosshair names the nearest
 * spot. A click drops a bump into the surface that runs outward as a ring and settles.
 *
 * The stage is sticky for the hero's run-out, so the terrain holds still while the words scroll away.
 * Same discipline as the other canvas heroes: ResizeObserver sizing, pixel ratio capped at 2, runs only
 * on screen with the tab visible, follows the theme class, window-level pointer tracking (the canvas takes
 * no pointer events), a still oblique frame under reduced motion, and a static 2D contour map (marching
 * squares on the same field) without WebGL2.
 */
export default function TerrainScene({ pins }: { pins: TerrainPin[] }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const glRef = useRef<HTMLCanvasElement>(null);
  const flatRef = useRef<HTMLCanvasElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const crossRef = useRef<HTMLDivElement>(null);
  const crossLabelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = glRef.current;
    const flat = flatRef.current;
    const layer = layerRef.current;
    const cross = crossRef.current;
    const crossLabel = crossLabelRef.current;
    const section = stage?.closest("section");
    if (!stage || !canvas || !flat || !layer || !cross || !crossLabel || !section) return;
    const copy = section.querySelector("[data-terrain-copy]");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pinEls = Array.from(layer.querySelectorAll<HTMLElement>("[data-pin]"));
    const markEls = Array.from(layer.querySelectorAll<SVGElement>("[data-mark]"));

    let disposed = false;
    let terrain: Terrain | null = null;
    let colors = readColors();
    let width = 0;
    let height = 0;
    let dpr = 1;
    let wide = true;

    // Camera.
    const proj = new Float32Array(16);
    const view = new Float32Array(16);
    const mvp = new Float32Array(16);
    const inv = new Float32Array(16);
    const v4 = new Float32Array(4);
    let dist = 4;
    let tilt = 0;
    let tiltMax = TILT_MAX;
    let yaw = YAW;
    let amp = 0;
    const shift = new Float32Array(2);
    // Words: boxes relative to the section, and per frame relative to the stage.
    const boxes = new Float32Array(MAX_RECTS * 4);
    const rects = new Float32Array(MAX_RECTS * 4);
    let boxCount = 0;
    let copyTop = 0;
    const clear = new Float32Array(2);
    const fade = new Float32Array([0, 0, 1, 0]); // thin, band, alpha, intro
    let still = false;

    // Pointer, in client px.
    let clientX = -1e5;
    let clientY = -1e5;
    let mouseInside = false;
    let tapUntil = 0;
    let presence = 0;
    const pointer = new Float32Array(3);
    let parX = 0;
    let parY = 0;
    const probe = new Float32Array([0, 0]);
    let probeLevel = 0;
    const world = new Float32Array(3); // picked x, y, hit
    let lastPickX = 1e5;
    let lastPickY = 1e5;
    let crossText = "";
    const ripples = new Float32Array(MAX_RIPPLES * 4);
    let rippleNext = 0;
    let time = 0;
    let intro = 0;

    /* ---- Layout -------------------------------------------------------------------------- */

    const measure = () => {
      if (disposed) return;
      const sr = section.getBoundingClientRect();
      boxCount = copy ? textBoxes(copy, sr, boxes) : 0;
      copyTop = Infinity;
      for (let i = 0; i < boxCount; i++) copyTop = Math.min(copyTop, boxes[i * 4 + 1]);
      if (!boxCount) copyTop = height * 0.6;
      for (const el of pinEls) el.dataset.w = String(el.offsetWidth);
    };

    const fit = () => {
      const aspect = width / Math.max(1, height);
      const pxPerUnit = Math.min(470, Math.max(250, Math.min(width, height * 1.6) / 3.3));
      const viewH = height / pxPerUnit;
      dist = viewH / 2 / Math.tan(FOV / 2);
      perspective(proj, FOV, aspect, dist * 0.2, dist * 4);
      tiltMax = wide ? TILT_MAX : TILT_MAX_SM;
      clear[0] = wide ? 10 : 6;
      clear[1] = wide ? 84 : 48;
    };

    /* ---- Scroll and camera ---------------------------------------------------------------- */

    /** Where the hero is in its scroll, as the parts of the choreography. */
    const scrollState = (out: { rise: number; settle: number; band: number; dy: number }) => {
      const sr = section.getBoundingClientRect();
      const st = stage.getBoundingClientRect();
      const s = Math.max(0, -sr.top);
      const run = Math.max(1, sr.height - st.height);
      out.dy = sr.top - st.top;
      if (still) {
        out.rise = 0;
        out.settle = 0;
        out.band = 1;
        return out;
      }
      out.rise = smooth(s / (run * 0.9));
      out.settle = smooth((s - run * 0.8) / (st.height * 0.7));
      out.band = smooth((s - run * 0.1) / (run * 0.8));
      return out;
    };
    const sc = { rise: 0, settle: 0, band: 0, dy: 0 };

    const camera = () => {
      orbit(view, 0, 0, dist, tilt, yaw);
      multiply(mvp, proj, view);
    };

    /** Where the city's centre sits on screen: in the open ground above the words, centring as they leave. */
    const placeShift = (rise: number) => {
      const fx = wide ? 0.62 : 0.5;
      const fy = wide ? Math.min(0.4, Math.max(0.28, (copyTop + sc.dy) / height / 2 + 0.05)) : 0.3;
      const x = fx + (0.54 - fx) * rise;
      const y = fy + (0.5 - fy) * rise;
      shift[0] = x * 2 - 1;
      shift[1] = 1 - y * 2;
    };

    /** Screen (css px in the stage) to world, on the displaced surface. */
    const pick = (x: number, y: number) => {
      world[2] = 0;
      if (!invert(inv, mvp) || !terrain) return false;
      const nx = (x / width) * 2 - 1 - shift[0];
      const ny = 1 - (y / height) * 2 - shift[1];
      transform(v4, inv, nx, ny, -1);
      const ox = v4[0] / v4[3];
      const oy = v4[1] / v4[3];
      const oz = v4[2] / v4[3];
      transform(v4, inv, nx, ny, 1);
      const fx = v4[0] / v4[3] - ox;
      const fy = v4[1] / v4[3] - oy;
      const fz = v4[2] / v4[3] - oz;
      if (fz >= 0) return false;
      let zg = 0;
      let px = 0;
      let py = 0;
      for (let k = 0; k < 4; k++) {
        const t = (zg - oz) / fz;
        px = ox + fx * t;
        py = oy + fy * t;
        zg = sampleField(terrain.field, px, py) * amp;
      }
      if (Math.abs(px) > HALF || Math.abs(py) > HALF) return false;
      world[0] = px;
      world[1] = py;
      world[2] = 1;
      return true;
    };

    /** The name of the spot nearest a world point: a named spot if one is close, else the road. */
    const nameAt = (x: number, y: number) => {
      if (!terrain) return "";
      let best = 0.13;
      let name = "";
      for (const f of terrain.features) {
        const d = Math.hypot(f.x - x, f.y - y);
        if (d < best) {
          best = d;
          name = f.name;
        }
      }
      if (name) return name;
      let bd = 0.06;
      const s = terrain.segs;
      for (let i = 0; i < terrain.count; i++) {
        const o = i * 6;
        const ax = s[o];
        const ay = s[o + 1];
        const bx = s[o + 2] - ax;
        const by = s[o + 3] - ay;
        if (Math.abs(ax - x) > 0.1 || Math.abs(ay - y) > 0.1) continue;
        const l2 = bx * bx + by * by || 1;
        const t = Math.min(1, Math.max(0, ((x - ax) * bx + (y - ay) * by) / l2));
        const d = Math.hypot(ax + bx * t - x, ay + by * t - y);
        if (d < bd) {
          bd = d;
          name = KIND_NAME[s[o + 4]] ?? "";
        }
      }
      return name;
    };

    /* ---- WebGL2 ------------------------------------------------------------------------- */

    type GL = {
      gl: WebGL2RenderingContext;
      surf: WebGLProgram;
      road: WebGLProgram;
      us: Uniforms;
      ur: Uniforms;
      tex: WebGLTexture;
      bufs: WebGLBuffer[];
      vaoS: WebGLVertexArrayObject;
      vaoR: WebGLVertexArrayObject;
      indices: number;
    };
    let g: GL | null = null;
    let ctx2d: CanvasRenderingContext2D | null = null;

    const setupGl = (gl: WebGL2RenderingContext, t: Terrain): GL | null => {
      try {
        const surf = program(gl, SURFACE_VS, SURFACE_FS);
        const road = program(gl, ROAD_VS, ROAD_FS);
        const loc = (p: WebGLProgram) => {
          const u: Uniforms = {};
          for (const n of NAMES) u[n] = gl.getUniformLocation(p, n);
          return u;
        };
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, GRID, GRID, 0, gl.RED, gl.FLOAT, t.field);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        // Surface mesh: a grid over the world.
        const M = window.matchMedia("(min-width: 768px)").matches ? 320 : 220;
        const verts = new Float32Array(M * M * 2);
        for (let y = 0; y < M; y++)
          for (let x = 0; x < M; x++) {
            verts[(y * M + x) * 2] = -HALF + (x / (M - 1)) * 2 * HALF;
            verts[(y * M + x) * 2 + 1] = -HALF + (y / (M - 1)) * 2 * HALF;
          }
        const idx = new Uint32Array((M - 1) * (M - 1) * 6);
        let k = 0;
        for (let y = 0; y < M - 1; y++)
          for (let x = 0; x < M - 1; x++) {
            const a = y * M + x;
            idx[k++] = a;
            idx[k++] = a + 1;
            idx[k++] = a + M;
            idx[k++] = a + 1;
            idx[k++] = a + M + 1;
            idx[k++] = a + M;
          }
        const vb = gl.createBuffer();
        const ib = gl.createBuffer();
        const vaoS = gl.createVertexArray();
        gl.bindVertexArray(vaoS);
        gl.bindBuffer(gl.ARRAY_BUFFER, vb);
        gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);

        // Roads: one quad per segment, instanced.
        const cb = gl.createBuffer();
        const sb = gl.createBuffer();
        const vaoR = gl.createVertexArray();
        gl.bindVertexArray(vaoR);
        gl.bindBuffer(gl.ARRAY_BUFFER, cb);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, sb);
        gl.bufferData(gl.ARRAY_BUFFER, t.segs, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 0);
        gl.vertexAttribDivisor(1, 1);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 24, 16);
        gl.vertexAttribDivisor(2, 1);
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.clearColor(0, 0, 0, 0);
        gl.clearDepth(1);
        if (!tex || !vb || !ib || !cb || !sb || !vaoS || !vaoR) throw new Error("buffers");
        return { gl, surf, road, us: loc(surf), ur: loc(road), tex, bufs: [vb, ib, cb, sb], vaoS, vaoR, indices: idx.length };
      } catch (err) {
        console.warn("Terrain hero: WebGL2 setup failed, drawing a still map instead.", err);
        return null;
      }
    };

    const disposeGl = () => {
      if (!g) return;
      const { gl } = g;
      if (!gl.isContextLost()) {
        gl.deleteProgram(g.surf);
        gl.deleteProgram(g.road);
        gl.deleteTexture(g.tex);
        for (const b of g.bufs) gl.deleteBuffer(b);
        gl.deleteVertexArray(g.vaoS);
        gl.deleteVertexArray(g.vaoR);
      }
      g = null;
    };

    const shared = (gl: WebGL2RenderingContext, u: Uniforms) => {
      gl.uniform1i(u.uH, 0);
      gl.uniform1f(u.uHalf, HALF);
      gl.uniform4fv(u.uRip, ripples);
      gl.uniform1f(u.uTime, time);
      gl.uniformMatrix4fv(u.uMVP, false, mvp);
      gl.uniform2fv(u.uShift, shift);
      gl.uniform1f(u.uAmp, amp);
      gl.uniform2f(u.uSize, width, height);
      gl.uniform1f(u.uDpr, dpr);
      gl.uniform4fv(u.uRects, rects);
      gl.uniform1i(u.uRectCount, boxCount);
      gl.uniform2fv(u.uClear, clear);
      gl.uniform4fv(u.uFade, fade);
      gl.uniform2f(u.uFog, dist * 1.22, dist * 1.9);
      gl.uniform3fv(u.uPointer, pointer);
      gl.uniform3f(u.uInk, colors.ink[0], colors.ink[1], colors.ink[2]);
      gl.uniform3f(u.uAccent, colors.accent[0], colors.accent[1], colors.accent[2]);
    };

    const renderGl = () => {
      if (!g || !terrain) return;
      const { gl } = g;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, g.tex);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.depthMask(true);
      gl.useProgram(g.surf);
      shared(gl, g.us);
      gl.uniform2fv(g.us.uProbe, probe);
      gl.uniform1f(g.us.uLevels, LEVELS);
      gl.bindVertexArray(g.vaoS);
      gl.drawElements(gl.TRIANGLES, g.indices, gl.UNSIGNED_INT, 0);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(false);
      gl.useProgram(g.road);
      shared(gl, g.ur);
      gl.uniform1f(g.ur.uLift, 0.006 + amp * 0.012);
      gl.bindVertexArray(g.vaoR);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, terrain.count);
      gl.bindVertexArray(null);
    };

    /* ---- 2D fallback: the same field as a still contour map, by marching squares ------------- */

    let iso: number[] | null = null;
    const render2d = () => {
      if (!ctx2d || !terrain) return;
      const c = ctx2d;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, flat.width, flat.height);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.lineCap = "round";
      iso ??= contours(terrain.field, LEVELS, 2);
      const [r, gg, b] = colors.ink.map((v) => Math.round(v * 255));
      const [ar, ag, ab] = colors.accent.map((v) => Math.round(v * 255));
      const ink = `rgb(${r} ${gg} ${b})`;
      const acc = `rgb(${ar} ${ag} ${ab})`;
      const sx = (x: number, y: number) => {
        transform(v4, mvp, x, y, 0);
        return [((v4[0] / v4[3] + shift[0]) * 0.5 + 0.5) * width, (0.5 - (v4[1] / v4[3] + shift[1]) * 0.5) * height];
      };
      // Same masks as the shader: the words' clearing, the bar, the bottom band, the world's edge.
      const maskAt = (x: number, y: number, wx: number, wy: number) => {
        let d = 1e5;
        for (let i = 0; i < boxCount; i++) {
          const qx = Math.max(rects[i * 4] - x, x - rects[i * 4 + 2], 0);
          const qy = Math.max(rects[i * 4 + 1] - y, y - rects[i * 4 + 3], 0);
          d = Math.min(d, Math.hypot(qx, qy));
        }
        let a = smooth((d - clear[0]) / (clear[1] - clear[0]));
        a *= smooth((y - 24) / 86);
        a *= 1 - smooth((y - height * 0.5) / (height * 0.485));
        a *= 1 - smooth((Math.hypot(wx * 0.92, wy) - HALF * 0.62) / (HALF * 0.31));
        return a;
      };
      // Paths bucketed by strength, so the whole map is a few dozen strokes.
      const BUCKETS = 6;
      const stroke = (list: number[], stride: number, style: (o: number) => [number, number, string] | null) => {
        const paths = new Map<string, Path2D>();
        for (let o = 0; o < list.length; o += stride) {
          const s = style(o);
          if (!s) continue;
          const [p, q] = [sx(list[o], list[o + 1]), sx(list[o + 2], list[o + 3])];
          if ((p[0] < 0 && q[0] < 0) || (p[1] < 0 && q[1] < 0) || (p[0] > width && q[0] > width) || (p[1] > height && q[1] > height)) continue;
          const m = maskAt((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, list[o], list[o + 1]) * s[0];
          const bucket = Math.round(m * BUCKETS);
          if (!bucket) continue;
          const key = `${bucket}|${s[1]}|${s[2]}`;
          let path = paths.get(key);
          if (!path) paths.set(key, (path = new Path2D()));
          path.moveTo(p[0], p[1]);
          path.lineTo(q[0], q[1]);
        }
        for (const [key, path] of paths) {
          const [bucket, w, color] = key.split("|");
          c.globalAlpha = +bucket / BUCKETS;
          c.lineWidth = +w;
          c.strokeStyle = color;
          c.stroke(path);
        }
      };
      stroke(iso, 5, (o) => {
        const l = iso![o + 4];
        const major = l % 5 === 0;
        return major ? [0.5, 1.1, ink] : [0.24, 0.6, ink];
      });
      const segs = Array.from(terrain.segs);
      const ROAD: Record<number, [number, number]> = {
        [KIND.local]: [0.46, 0.6],
        [KIND.arterial]: [0.78, 1],
        [KIND.freeway]: [0.95, 1.05],
        [KIND.ramp]: [0.8, 0.85],
        [KIND.highway]: [0.66, 0.9],
        [KIND.farm]: [0.26, 0.6],
        [KIND.river]: [0.34, 0.6],
        [KIND.rail]: [0.55, 0.75],
      };
      stroke(segs, 6, (o) => {
        const k = segs[o + 4];
        const [a, w] = ROAD[k];
        return [a * segs[o + 5], w, k === KIND.freeway || k === KIND.ramp ? acc : ink];
      });
      c.globalAlpha = 1;
    };

    /* ---- Labels -------------------------------------------------------------------------- */

    const setLabels = (alpha: number) => {
      layer.style.opacity = String(alpha);
      layer.dataset.on = alpha > 0.05 ? "1" : "0";
      if (!terrain) return;
      const placed: number[] = [];
      const max = width < 640 ? 3 : pins.length;
      let shown = 0;
      pins.forEach((p, i) => {
        const el = pinEls[i];
        const mark = markEls[i];
        const spot = terrain!.pins[p.key];
        let ok = !!spot && alpha > 0.3 && shown < max;
        let x = 0;
        let y = 0;
        if (ok && spot) {
          const h = sampleField(terrain!.field, spot.x, spot.y) * amp;
          transform(v4, mvp, spot.x, spot.y, h);
          x = ((v4[0] / v4[3] + shift[0]) * 0.5 + 0.5) * width;
          y = (0.5 - (v4[1] / v4[3] + shift[1]) * 0.5) * height;
          const w = +(el.dataset.w ?? 160);
          const x0 = x + 10;
          const y0 = y - 30;
          const x1 = x0 + w;
          const y1 = y + 2;
          ok = x > 12 && x1 < width - 12 && y0 > 80 && y1 < height * 0.9;
          // Clear of the words and of the other labels.
          for (let r = 0; ok && r < boxCount; r++)
            if (x1 + 16 > rects[r * 4] && x0 - 16 < rects[r * 4 + 2] && y1 + 16 > rects[r * 4 + 1] && y0 - 16 < rects[r * 4 + 3]) ok = false;
          for (let k = 0; ok && k < placed.length; k += 4)
            if (x1 + 8 > placed[k] && x0 - 8 < placed[k + 2] && y1 + 8 > placed[k + 1] && y0 - 8 < placed[k + 3]) ok = false;
          if (ok) placed.push(x0, y0, x1, y1);
        }
        el.dataset.shown = ok ? "true" : "false";
        mark.dataset.shown = ok ? "true" : "false";
        if (ok) {
          shown++;
          el.style.transform = `translate(${(x + 10).toFixed(1)}px, ${(y - 30).toFixed(1)}px)`;
          mark.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
          const near = presence > 0.3 && Math.hypot(pointer[0] - x, pointer[1] - y) < 70;
          el.dataset.lit = near ? "true" : "false";
          mark.dataset.lit = near ? "true" : "false";
        }
      });
    };

    const setCross = () => {
      const x = pointer[0];
      const y = pointer[1];
      let overWords = false;
      for (let r = 0; r < boxCount; r++)
        if (x > rects[r * 4] - 12 && x < rects[r * 4 + 2] + 12 && y > rects[r * 4 + 1] - 12 && y < rects[r * 4 + 3] + 12) overWords = true;
      const on = presence > 0.4 && world[2] > 0 && !overWords && fade[2] > 0.4 && y > 70;
      cross.dataset.on = on ? "true" : "false";
      if (!on) return;
      cross.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      if (Math.hypot(world[0] - lastPickX, world[1] - lastPickY) > 0.008) {
        lastPickX = world[0];
        lastPickY = world[1];
        const name = nameAt(world[0], world[1]);
        if (name !== crossText) {
          crossText = name;
          crossLabel.textContent = name;
          crossLabel.dataset.empty = name ? "false" : "true";
        }
      }
      // Keep the readout on screen: flip it to the left near the right edge.
      cross.dataset.flip = x > width - 220 ? "true" : "false";
    };

    /* ---- Frame --------------------------------------------------------------------------- */

    const update = (dt: number) => {
      time += dt;
      intro = Math.min(1, intro + dt / INTRO);
      scrollState(sc);
      for (let i = 0; i < boxCount; i++) {
        rects[i * 4] = boxes[i * 4];
        rects[i * 4 + 1] = boxes[i * 4 + 1] + sc.dy;
        rects[i * 4 + 2] = boxes[i * 4 + 2];
        rects[i * 4 + 3] = boxes[i * 4 + 3] + sc.dy;
      }

      const now = performance.now();
      if (tapUntil && now > tapUntil) tapUntil = 0;
      const active = mouseInside || tapUntil > 0;
      presence += ((active ? 1 : 0) - presence) * (1 - Math.exp(-dt * (active ? 8 : 5)));
      const r = stage.getBoundingClientRect();
      pointer[0] = clientX - r.left;
      pointer[1] = clientY - r.top;
      pointer[2] = presence;

      // Camera: plan view eases into a lean on load; scroll leans it further, then the leaving hero
      // settles it back to plan view as the relief flattens.
      const e = 1 - Math.pow(1 - intro, 3);
      let t = TILT_REST * e;
      t += (1 - t) * sc.rise;
      t += (0.04 - t) * sc.settle;
      // Hover parallax: a slight lean toward the pointer.
      const tx = active ? pointer[0] / width - 0.5 : 0;
      const ty = active ? pointer[1] / height - 0.5 : 0;
      parX += (tx - parX) * (1 - Math.exp(-dt * 2.5));
      parY += (ty - parY) * (1 - Math.exp(-dt * 2.5));
      tilt = Math.max(0, t * tiltMax - parY * 0.05);
      yaw = YAW + Math.sin(time * 0.06) * SWAY + parX * 0.06;
      amp = RELIEF * e * (1 - sc.settle);
      placeShift(sc.rise);
      camera();

      fade[0] = sc.settle;
      fade[1] = sc.band;
      fade[2] = 1 - smooth((sc.settle - 0.75) / 0.25);
      fade[3] = intro;

      // The probe: the level under the pointer.
      if (presence > 0.01 && pick(pointer[0], pointer[1]) && terrain) {
        const h = sampleField(terrain.field, world[0], world[1]);
        probeLevel = Math.round(h * LEVELS);
      }
      const want = presence > 0.01 && world[2] > 0 && probeLevel >= 1 ? presence : 0;
      probe[0] = probeLevel;
      probe[1] += (want * 0.75 - probe[1]) * (1 - Math.exp(-dt * 8));

      setLabels(Math.min(1, fade[2] * smooth((intro - 0.35) / 0.4)) * (1 - smooth((sc.rise - 0.2) / 0.5)));
      setCross();
    };

    let raf = 0;
    let last = 0;
    let onScreen = false;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(1 / 30, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      update(dt);
      renderGl();
    };

    /** One settled frame: oblique, no pointer, nothing moving. */
    const drawStill = () => {
      if (!terrain || width < 1) return;
      intro = 1;
      presence = 0;
      probe[1] = 0;
      scrollState(sc);
      for (let i = 0; i < boxCount * 4; i++) rects[i] = boxes[i];
      tilt = (g ? TILT_STILL : 0) * tiltMax;
      yaw = YAW;
      amp = g ? RELIEF : 0;
      placeShift(0);
      camera();
      fade.set([0, 1, 1, 1]);
      pointer[2] = 0;
      if (g) renderGl();
      else render2d();
      setLabels(1);
      cross.dataset.on = "false";
    };

    const running = () => !!g && onScreen && !document.hidden && !reduce.matches && width > 0;
    const sync = () => {
      still = reduce.matches || !g;
      stage.dataset.still = still ? "true" : "false";
      layer.dataset.still = stage.dataset.still;
      if (running()) {
        if (!raf) {
          last = 0;
          raf = requestAnimationFrame(frame);
        }
      } else {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        if (still) drawStill();
      }
    };

    const resize = () => {
      const r = stage.getBoundingClientRect();
      width = Math.round(r.width);
      height = Math.round(r.height);
      if (width < 1 || height < 1) return;
      dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      wide = window.matchMedia("(min-width: 1024px)").matches;
      for (const c of [canvas, flat]) {
        c.width = Math.max(1, Math.round(width * dpr));
        c.height = Math.max(1, Math.round(height * dpr));
      }
      fit();
      measure();
      sync();
    };

    /* ---- Pointer ------------------------------------------------------------------------- */

    const interactive = (t: EventTarget | null) =>
      t instanceof Element && !!t.closest("a, button, input, select, textarea, label, [role='button'], [data-no-ripple]");
    const onMove = (e: PointerEvent) => {
      clientX = e.clientX;
      clientY = e.clientY;
      const r = stage.getBoundingClientRect();
      const sr = section.getBoundingClientRect();
      const inside = clientX >= r.left && clientX <= r.right && clientY >= Math.max(r.top, sr.top) && clientY <= Math.min(r.bottom, sr.bottom);
      if (e.pointerType === "mouse") mouseInside = inside;
    };
    const onDown = (e: PointerEvent) => {
      onMove(e);
      if (!raf) return;
      const r = stage.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      if (x < 0 || y < 0 || x > r.width || y > r.height) return;
      if (e.pointerType !== "mouse") tapUntil = performance.now() + 1600;
      if (interactive(e.target)) return;
      if (!pick(x, y)) return;
      const i = rippleNext * 4;
      ripples[i] = world[0];
      ripples[i + 1] = world[1];
      ripples[i + 2] = time;
      ripples[i + 3] = 1;
      rippleNext = (rippleNext + 1) % MAX_RIPPLES;
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === "mouse") mouseInside = false;
    };

    /* ---- Setup --------------------------------------------------------------------------- */

    const onLost = (e: Event) => {
      e.preventDefault();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      g = null;
      ctx2d = flat.getContext("2d");
      canvas.dataset.renderer = "2d";
      sync();
    };
    const onRestored = () => {
      const gl = canvas.getContext("webgl2");
      if (gl && terrain) g = setupGl(gl, terrain);
      if (g) {
        ctx2d?.clearRect(0, 0, flat.width, flat.height);
        canvas.dataset.renderer = "webgl2";
      }
      sync();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    if (copy) ro.observe(copy);
    const io = new IntersectionObserver(
      ([e]) => {
        onScreen = e.isIntersecting;
        sync();
      },
      { threshold: 0 },
    );
    const mo = new MutationObserver(() => {
      colors = readColors();
      if (!raf) sync();
    });
    const onAnim = () => {
      measure();
      if (!raf) sync();
    };

    // Build the ground after first paint, so the words never wait for it.
    const start = window.setTimeout(() => {
      if (disposed) return;
      terrain = buildTerrain();
      const gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: false,
        premultipliedAlpha: true,
        depth: true,
        stencil: false,
        powerPreference: "high-performance",
      });
      g = gl ? setupGl(gl, terrain) : null;
      if (!g) ctx2d = flat.getContext("2d");
      canvas.dataset.renderer = g ? "webgl2" : ctx2d ? "2d" : "none";
      io.observe(stage);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerdown", onDown, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
      document.addEventListener("visibilitychange", sync);
      reduce.addEventListener("change", sync);
      canvas.addEventListener("webglcontextlost", onLost);
      canvas.addEventListener("webglcontextrestored", onRestored);
      copy?.addEventListener("animationend", onAnim);
      void document.fonts?.ready.then(onAnim);
      resize();
      stage.dataset.on = "true";
    }, 0);

    return () => {
      disposed = true;
      window.clearTimeout(start);
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", sync);
      reduce.removeEventListener("change", sync);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      copy?.removeEventListener("animationend", onAnim);
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      const gl = g?.gl;
      disposeGl();
      // Free the context once the canvas is really gone (not on React's dev remount of the same canvas).
      window.setTimeout(() => {
        if (!canvas.isConnected) gl?.getExtension("WEBGL_lose_context")?.loseContext();
      }, 0);
    };
  }, [pins]);

  return (
    <>
      {/* The ground, behind the words. Sticky through the hero's run-out; scrolls with the page when still. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div
          ref={stageRef}
          data-on="false"
          className="sticky top-0 h-svh w-full overflow-hidden opacity-0 transition-opacity duration-700 ease-road data-[on=true]:opacity-100 data-[still=true]:relative"
        >
          <canvas ref={glRef} className="absolute inset-0 block size-full" />
          <canvas ref={flatRef} className="absolute inset-0 block size-full" />
        </div>
      </div>
      {/* Labels and the probe, above the words' layer but clear of them. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div
          ref={layerRef}
          data-on="0"
          className="sticky top-0 h-svh w-full overflow-hidden opacity-0 data-[still=true]:relative"
        >
          <svg aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
            {pins.map((p) => (
              <g key={p.key} data-mark="" data-shown="false" className="data-[shown=false]:hidden">
                <line x1={0} y1={0} x2={10} y2={-8} className="stroke-ink-3" strokeWidth={1} />
                <circle
                  r={3.5}
                  className="fill-bg stroke-ink transition-[fill,stroke] duration-300 ease-road [[data-lit=true]>&]:fill-paint"
                  strokeWidth={1.25}
                />
              </g>
            ))}
          </svg>
          {pins.map((p) => (
            <Link
              key={p.key}
              href={`/research#${p.slug}`}
              data-pin=""
              data-shown="false"
              data-lit="false"
              tabIndex={-1}
              aria-hidden="true"
              className={cn(
                "group/pin pointer-events-auto absolute top-0 left-0 flex flex-col bg-bg px-1.5 py-1",
                "data-[shown=false]:invisible",
              )}
            >
              <span
                className={cn(
                  "font-mono text-meta whitespace-nowrap text-ink",
                  "underline decoration-transparent decoration-2 underline-offset-4 transition-[text-decoration-color] duration-300 ease-road",
                  "group-data-[lit=true]/pin:decoration-paint-ink group-hover/pin:decoration-paint-ink group-hover/pin:[text-decoration-style:dashed]",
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
          <div
            ref={crossRef}
            aria-hidden="true"
            data-on="false"
            data-flip="false"
            className="group/x absolute top-0 left-0 data-[on=false]:invisible"
          >
            <svg width={40} height={40} viewBox="-20 -20 40 40" className="absolute -top-5 -left-5 max-w-none overflow-visible">
              <path d="M-18 0H-6M6 0H18M0 -18V-6M0 6V18" className="stroke-ink" strokeWidth={1} fill="none" />
            </svg>
            <span
              ref={crossLabelRef}
              data-empty="true"
              className="absolute top-2.5 left-5 bg-bg px-1 font-mono text-meta whitespace-nowrap text-ink group-data-[flip=true]/x:right-5 group-data-[flip=true]/x:left-auto data-[empty=true]:hidden"
            />
          </div>
          <div className="mx-auto w-full max-w-[1440px] px-4 pt-[calc(65px+1rem)] sm:px-6 lg:px-8">
            <p className="meta text-right">
              <span className="bg-bg px-1">Illustrative surface, not crash data</span>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
