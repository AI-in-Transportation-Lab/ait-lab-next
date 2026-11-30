"use client";

import { useEffect, useRef, useState } from "react";
import { LINE_FS, LINE_VS, MAX_KEEP, program } from "./spacetime-gl";
import { Traffic, V_IN } from "./spacetime-sim";

const MAX_DPR = 2;
/** Drawn length of road (m), a little under 2.5 miles. */
const ROAD = 4000;
/** Approach simulated below the chart (m); the run-out shows the top of it. */
const APPROACH = 1500;
/** Seconds of simulated time between stored samples, rows in the history ring, and the simulation step. */
const DELTA = 1;
const ROWS = 900;
const STEP = 0.25;
/** Free-flow lines rise at this slope (screen px up per px across). */
const SLOPE = 1.7;
/** How fast the chart scrolls, css px per real second. */
const SCROLL_WIDE = 26;
const SCROLL_NARROW = 17;
/** Simulated seconds of history before the first frame. */
const WARMUP = 900;
const MILE = 1609.344;
const MAX_TAGS = 4;
/** Keep-out rectangles: the parts of the words first, then the speed readout. */
const KEEP_WORDS = 6;
const KEEP_TAG = 6;

type Rgb = [number, number, number];
type Uniforms = Record<string, WebGLUniformLocation | null>;
const NAMES = [
  "uTex",
  "uSlots",
  "uRows",
  "uHead",
  "uSim",
  "uLast",
  "uDelta",
  "uNowX",
  "uPxS",
  "uPxM",
  "uY0",
  "uSize",
  "uWidth",
  "uDpr",
  "uHi",
  "uHiSeed",
  "uInk",
  "uAccent",
  "uAlpha",
  "uKeep",
  "uFeather",
  "uKeepFloor",
  "uFadeX",
  "uTop",
  "uRunout",
  "uReveal",
  "uHiOn",
] as const;

/** Axis ticks, laid out on resize. */
type Axes = {
  nowX: number;
  plotTop: number;
  y0: number;
  time: { x: number; label: string }[];
  pos: { y: number; label: string }[];
  wide: boolean;
};

/** Reads a CSS color in any syntax by painting one pixel with it. */
function colorReader() {
  const c = document.createElement("canvas");
  c.width = 1;
  c.height = 1;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  return (value: string, fallback: Rgb): Rgb => {
    if (!ctx || !value) return fallback;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#000";
    ctx.fillStyle = value;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [d[0] / 255, d[1] / 255, d[2] / 255];
  };
}

const interactive = (t: EventTarget | null) =>
  t instanceof Element && !!t.closest("a, button, input, select, textarea, label, [role='button'], [data-no-probe]");

/**
 * The space-time hero's canvas. A freeway simulated with the Intelligent Driver Model, drawn the way traffic
 * engineers draw it: time runs left to right, position along the road bottom to top, one thin line per car.
 * The right edge is now; the chart writes itself there and older history scrolls left and fades. Where cars
 * bunch and slow, lines flatten and turn paint yellow, and stop-and-go waves show as bands that travel back
 * upstream (down the chart). Below position zero the approach runs on into the run-out, where every car
 * holds the same speed, so the lines straighten into parallel strokes and thin out into the page.
 *
 * The pointer is a time cursor: a hairline and a readout of the simulated speed of the car nearest to it,
 * whose whole line is picked out. A click (or tap) slows traffic at that point for a few seconds, and the
 * shockwave it starts spreads upstream. Reduced motion gets one still chart with one clear shockwave.
 *
 * Same discipline as the other canvas heroes: ResizeObserver, pixel ratio capped at 2, runs only on screen
 * with the tab visible, follows the theme class, window-level pointer tracking (the canvas takes no pointer
 * events), cleanup on unmount, and a still 2D drawing without WebGL2.
 */
export default function SpacetimeScene() {
  const ref = useRef<HTMLCanvasElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const speedRef = useRef<HTMLSpanElement>(null);
  const slowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [axes, setAxes] = useState<Axes | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    const cursor = cursorRef.current;
    const tag = tagRef.current;
    const speedEl = speedRef.current;
    if (!canvas || !parent || !cursor || !tag || !speedEl) return;
    const section = canvas.closest("section");
    const copy = section?.querySelector<HTMLElement>("[data-spacetime-copy]") ?? null;
    const runoutEl = section?.querySelector<HTMLElement>("[data-spacetime-runout]") ?? null;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = colorReader();

    // ---- Layout (css px), recomputed on resize ----
    let width = 0;
    let height = 0;
    let dpr = 1;
    let wide = true;
    let nowX = 0;
    let plotTop = 0;
    let y0 = 0;
    let pxM = 0.2;
    let pxS = 3;
    let rate = 8;
    let runoutM = 600;
    const fadeX = new Float32Array(2);
    const top = new Float32Array(2);
    const keep = new Float32Array(MAX_KEEP * 4).fill(-1e5);
    const copyBox = new Float32Array(4).fill(-1e5);

    // ---- Simulation and history ----
    let sim: Traffic | null = null;
    let slots = 0;
    let data = new Float32Array(0);
    let head = 0;
    let last = 0;
    let ahead = 0; // simulated seconds past the last step, for a smooth scroll
    const simNow = () => (sim ? sim.time + ahead : 0);

    // ---- Theme ----
    const theme = { ink: [1, 1, 1] as Rgb, accent: [1, 0.78, 0.17] as Rgb, light: false, alpha: 0.5, floor: 0.07 };
    const readTheme = () => {
      const root = document.documentElement;
      const cs = getComputedStyle(root);
      theme.light = !root.classList.contains("dark");
      theme.ink = read(cs.getPropertyValue("--ink").trim(), theme.light ? [0.06, 0.07, 0.07] : [0.95, 0.95, 0.93]);
      const paint = read(cs.getPropertyValue("--paint").trim(), [1, 0.78, 0.17]);
      const paintInk = read(cs.getPropertyValue("--paint-ink").trim(), paint);
      // On paper the yellow fill is too pale for hairlines and the accent ink alone reads brown: take a
      // deep sign yellow between the two, as the points hero does.
      theme.accent = theme.light
        ? [(paint[0] + paintInk[0] * 1.4) / 2.4, (paint[1] + paintInk[1] * 1.4) / 2.4, (paint[2] + paintInk[2] * 1.4) / 2.4]
        : paint;
      theme.alpha = theme.light ? 0.62 : 0.5;
      theme.floor = theme.light ? 0.06 : 0.07;
    };
    readTheme();

    // ---- Pointer ----
    let clientX = -1e5;
    let clientY = -1e5;
    let mouseInside = false;
    let tapUntil = 0;
    let hiSlot = -1;
    let hiSeed = 0;
    let probeOn = false;
    let lastSpeed = "";
    // Slowdown tags: simulated time and y of each click, and whether it is showing.
    const tagT = new Float32Array(MAX_TAGS);
    const tagY = new Float32Array(MAX_TAGS);
    const tagOn = new Uint8Array(MAX_TAGS);
    let tagNext = 0;
    let reveal = 0;

    /** Position (m) and speed of `slot` at simulated time t, or false where it has no line. */
    const sample = { pos: 0, vel: 0, seed: 0 };
    const at = (t: number, slot: number) => {
      const now = simNow();
      if (t > now) return false;
      let nr: number;
      let or: number;
      let tn: number;
      let to: number;
      if (t >= last) {
        nr = head;
        tn = now;
        or = (head - 1 + ROWS) % ROWS;
        to = last;
      } else {
        const j = Math.floor((last - t) / DELTA);
        if (j + 3 >= ROWS) return false;
        nr = (head - 1 - j + ROWS * 2) % ROWS;
        tn = last - j * DELTA;
        or = (nr - 1 + ROWS) % ROWS;
        to = tn - DELTA;
      }
      const a = (or * slots + slot) * 4;
      const b = (nr * slots + slot) * 4;
      if (data[a] < -1e8 || data[b] < -1e8 || data[b] < data[a] - 0.5 || data[a + 2] !== data[b + 2]) return false;
      const f = tn - to > 1e-4 ? Math.min(1, Math.max(0, (t - to) / (tn - to))) : 1;
      sample.pos = data[a] + (data[b] - data[a]) * f;
      sample.vel = data[a + 1] + (data[b + 1] - data[a + 1]) * f;
      sample.seed = data[b + 2];
      return true;
    };

    const hideProbe = () => {
      if (!probeOn && hiSlot < 0) return;
      probeOn = false;
      hiSlot = -1;
      cursor.style.opacity = "0";
      tag.style.opacity = "0";
      keep.fill(-1e5, KEEP_TAG * 4, KEEP_TAG * 4 + 4);
    };

    /** Places the cursor at the pointer and finds the car nearest to it. */
    const probe = () => {
      const r = canvas.getBoundingClientRect();
      const x = clientX - r.left;
      const y = clientY - r.top;
      const active = mouseInside || tapUntil > performance.now();
      const inCopy = x > copyBox[0] && x < copyBox[2] && y > copyBox[1] && y < copyBox[3];
      if (!sim || !active || inCopy || x < fadeX[1] * 0.35 || x > nowX || y < plotTop - 8 || y > y0 + 4) {
        hideProbe();
        return;
      }
      const t = simNow() - (nowX - x) / pxS;
      const p = (y0 - y) / pxM;
      let best = -1;
      let bestD = 36 / pxM;
      let v = 0;
      let seed = 0;
      for (let i = 0; i < sim.used; i++) {
        if (!at(t, i)) continue;
        const d = Math.abs(sample.pos - p);
        if (d < bestD) {
          bestD = d;
          best = i;
          v = sample.vel;
          seed = sample.seed;
        }
      }
      probeOn = true;
      cursor.style.opacity = "1";
      cursor.style.transform = `translate3d(${x}px, 0, 0)`;
      if (best < 0) {
        hiSlot = -1;
        tag.style.opacity = "0";
        keep.fill(-1e5, KEEP_TAG * 4, KEEP_TAG * 4 + 4);
        return;
      }
      hiSlot = best;
      hiSeed = seed;
      const text = `${Math.round(v * 2.23694)} mph`;
      if (text !== lastSpeed) {
        speedEl.textContent = text;
        lastSpeed = text;
      }
      const flip = x > nowX - 120;
      const tx = flip ? x - 12 - 96 : x + 12;
      const ty = Math.max(plotTop, y - 46);
      tag.style.opacity = "1";
      tag.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      keep.set([tx - 6, ty - 4, tx + 100, ty + 42], KEEP_TAG * 4);
    };

    const placeTags = () => {
      const now = simNow();
      for (let i = 0; i < MAX_TAGS; i++) {
        const el = slowRefs.current[i];
        if (!el) continue;
        if (!tagOn[i]) {
          if (el.style.opacity !== "0") el.style.opacity = "0";
          continue;
        }
        const x = nowX - (now - tagT[i]) * pxS;
        const fade = Math.min(1, Math.max(0, (x - fadeX[1] * 0.6) / (fadeX[1] * 0.6)));
        if (fade <= 0) tagOn[i] = 0;
        el.style.opacity = String(fade);
        el.style.transform = `translate3d(${x}px, ${tagY[i]}px, 0)`;
      }
    };

    const onMove = (e: PointerEvent) => {
      clientX = e.clientX;
      clientY = e.clientY;
      const r = canvas.getBoundingClientRect();
      const inside = clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
      if (e.pointerType === "mouse") mouseInside = inside && !interactive(e.target);
      if (!raf) requestStill();
    };
    const onDown = (e: PointerEvent) => {
      onMove(e);
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      if (x < 0 || y < 0 || x > r.width || y > r.height || interactive(e.target)) return;
      if (e.pointerType !== "mouse") tapUntil = performance.now() + 1600;
      const inCopy = x > copyBox[0] && x < copyBox[2] && y > copyBox[1] && y < copyBox[3];
      const p = (y0 - y) / pxM;
      if (!sim || reduce.matches || inCopy || x > nowX + 48 || p < ROAD * 0.12 || p > ROAD * 0.97) {
        if (!raf) requestStill();
        return;
      }
      sim.incident(p);
      const i = tagNext;
      tagT[i] = simNow();
      tagY[i] = y;
      tagOn[i] = 1;
      tagNext = (tagNext + 1) % MAX_TAGS;
      kick();
    };
    const onLeave = (e: PointerEvent) => {
      // Lifting a finger fires pointerleave on <html>; only a mouse leaving ends the probe.
      if (e.pointerType === "mouse") mouseInside = false;
      if (!raf) requestStill();
    };

    // ---- WebGL2 ----
    type GL = { gl: WebGL2RenderingContext; prog: WebGLProgram; u: Uniforms; tex: WebGLTexture; vao: WebGLVertexArrayObject };
    let g: GL | null = null;
    let lost = false;

    const initGL = (gl: WebGL2RenderingContext): GL | null => {
      try {
        const prog = program(gl, LINE_VS, LINE_FS);
        const u: Uniforms = {};
        for (const n of NAMES) u[n] = gl.getUniformLocation(prog, n);
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, slots, ROWS, 0, gl.RGBA, gl.FLOAT, data);
        const vao = gl.createVertexArray();
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.clearColor(0, 0, 0, 0);
        const err = gl.getError();
        if (err !== gl.NO_ERROR) throw new Error(`GL error ${err}`);
        return { gl, prog, u, tex: tex!, vao: vao! };
      } catch (err) {
        console.warn("Space-time hero: WebGL2 setup failed, drawing a still chart instead.", err);
        return null;
      }
    };

    const disposeGL = () => {
      if (!g) return;
      const { gl } = g;
      if (!gl.isContextLost()) {
        gl.deleteProgram(g.prog);
        gl.deleteTexture(g.tex);
        gl.deleteVertexArray(g.vao);
      }
      g = null;
    };

    const uploadRow = (row: number) => {
      if (!g) return;
      const { gl } = g;
      gl.bindTexture(gl.TEXTURE_2D, g.tex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, slots, 1, gl.RGBA, gl.FLOAT, data, row * slots * 4);
    };

    const commit = () => {
      if (!sim) return;
      sim.record(data, head * slots * 4, slots, 0);
      uploadRow(head);
      last = sim.time;
      head = (head + 1) % ROWS;
    };

    const advance = (seconds: number) => {
      if (!sim) return;
      let n = Math.floor(seconds / STEP);
      while (n-- > 0) {
        sim.step(STEP);
        if (sim.time >= last + DELTA - 1e-4) commit();
      }
    };

    const writeLive = () => {
      if (!sim) return;
      sim.record(data, head * slots * 4, slots, ahead);
      uploadRow(head);
    };

    const render = () => {
      if (!g || !sim) return;
      const { gl, u } = g;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(g.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, g.tex);
      gl.uniform1i(u.uTex, 0);
      const used = Math.max(1, sim.used);
      gl.uniform1i(u.uSlots, used);
      gl.uniform1i(u.uRows, ROWS);
      gl.uniform1i(u.uHead, head);
      gl.uniform1f(u.uSim, simNow());
      gl.uniform1f(u.uLast, last);
      gl.uniform1f(u.uDelta, DELTA);
      gl.uniform1f(u.uNowX, nowX);
      gl.uniform1f(u.uPxS, pxS);
      gl.uniform1f(u.uPxM, pxM);
      gl.uniform1f(u.uY0, y0);
      gl.uniform2f(u.uSize, width, height);
      gl.uniform1f(u.uWidth, wide ? 1 : 0.9);
      gl.uniform1f(u.uDpr, dpr);
      gl.uniform1i(u.uHi, hiSlot);
      gl.uniform1f(u.uHiSeed, hiSeed);
      gl.uniform1f(u.uHiOn, hiSlot >= 0 ? 1 : 0);
      gl.uniform3f(u.uInk, theme.ink[0], theme.ink[1], theme.ink[2]);
      gl.uniform3f(u.uAccent, theme.accent[0], theme.accent[1], theme.accent[2]);
      gl.uniform1f(u.uAlpha, theme.alpha);
      gl.uniform4fv(u.uKeep, keep);
      gl.uniform1f(u.uFeather, wide ? 40 : 28);
      gl.uniform1f(u.uKeepFloor, theme.floor);
      gl.uniform2fv(u.uFadeX, fadeX);
      gl.uniform2fv(u.uTop, top);
      gl.uniform1f(u.uRunout, runoutM);
      gl.uniform1f(u.uReveal, reveal);
      // Only the rows that reach the screen.
      const rows = Math.min(ROWS - 2, Math.ceil(nowX / (pxS * DELTA)) + 2);
      gl.bindVertexArray(g.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, rows * used);
      gl.bindVertexArray(null);
    };

    // ---- 2D fallback: one still chart, lines batched by speed and age. ----
    let ctx2d: CanvasRenderingContext2D | null = null;
    const render2d = () => {
      if (!ctx2d || !sim) return;
      const c = ctx2d;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.lineWidth = 1;
      const now = simNow();
      const rows = Math.min(ROWS - 2, Math.ceil(nowX / (pxS * DELTA)) + 2);
      const ink = `rgb(${theme.ink.map((v) => Math.round(v * 255)).join(" ")})`;
      const accent = `rgb(${theme.accent.map((v) => Math.round(v * 255)).join(" ")})`;
      // Age bands (older is fainter) by two speed classes.
      const BANDS = 8;
      for (let band = 0; band < BANDS; band++) {
        for (let slow = 0; slow < 2; slow++) {
          c.beginPath();
          for (let s = 0; s < sim.used; s++) {
            for (let k = 0; k < rows; k++) {
              const nr = (head - k + ROWS * 2) % ROWS;
              const or = (nr - 1 + ROWS) % ROWS;
              const a = (or * slots + s) * 4;
              const b = (nr * slots + s) * 4;
              if (data[a] < -1e8 || data[b] < -1e8 || data[b] < data[a] - 0.5 || data[a + 2] !== data[b + 2]) continue;
              const tb = k === 0 ? now : last - (k - 1) * DELTA;
              const xb = nowX - (now - tb) * pxS;
              const xa = nowX - (now - (last - k * DELTA)) * pxS;
              const age = Math.min(BANDS - 1, Math.floor((xb / Math.max(1, fadeX[1])) * BANDS));
              if (age !== band) continue;
              if ((data[b + 1] < 8 ? 1 : 0) !== slow) continue;
              const ya = y0 - data[a] * pxM;
              const yb = y0 - data[b] * pxM;
              const depth = Math.max(0, -data[b]) / runoutM;
              if (depth > data[b + 2] * 0.9 || ya < top[0]) continue;
              c.moveTo(xa, ya);
              c.lineTo(xb, yb);
            }
          }
          c.strokeStyle = slow ? accent : ink;
          c.globalAlpha = theme.alpha * (slow ? 1 : 0.62) * ((band + 0.5) / BANDS);
          c.stroke();
        }
      }
      // Quiet behind the words: erase in steps out from each part, a stepped version of the shader's feather.
      c.globalCompositeOperation = "destination-out";
      const feather = wide ? 40 : 28;
      for (let q = 0; q < KEEP_WORDS * 4; q += 4) {
        if (keep[q] < -1e4) continue;
        for (let step = 0; step < 4; step++) {
          const grow = feather * (1 - step / 4);
          c.globalAlpha = 0.3;
          c.fillRect(keep[q] - grow, keep[q + 1] - grow, keep[q + 2] - keep[q] + grow * 2, keep[q + 3] - keep[q + 1] + grow * 2);
        }
      }
      c.globalCompositeOperation = "source-over";
      c.globalAlpha = 1;
    };

    // ---- Loop ----
    let raf = 0;
    let lastFrame = 0;
    let onScreen = false;
    let introStart = -1;

    const paint = () => {
      probe();
      placeTags();
      if (g) render();
      else render2d();
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(1 / 20, lastFrame ? (now - lastFrame) / 1000 : 1 / 60);
      lastFrame = now;
      if (introStart < 0) introStart = now;
      // The intro writes the chart from left to right, then the clock starts.
      const k = Math.min(1, (now - introStart) / 1500);
      reveal = (1 - Math.pow(1 - k, 3)) * (width + 40);
      if (k >= 1) {
        ahead += dt * rate;
        const whole = Math.floor(ahead / STEP) * STEP;
        if (whole > 0) {
          advance(Math.min(whole, STEP * 24));
          ahead -= whole;
        }
      }
      writeLive();
      paint();
    };

    const running = () => onScreen && !document.hidden && !reduce.matches && width > 0 && !lost && !!g;
    const kick = () => {
      if (running() && !raf) {
        lastFrame = 0;
        raf = requestAnimationFrame(frame);
      }
    };
    let stillQueued = 0;
    const requestStill = () => {
      if (stillQueued || width < 1) return;
      stillQueued = requestAnimationFrame(() => {
        stillQueued = 0;
        if (!raf && !lost) paint();
      });
    };
    const sync = () => {
      if (running()) kick();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (!raf && width > 0 && !lost) {
        if (reduce.matches || !g) reveal = width + 40;
        writeLive();
        paint();
      }
    };

    // ---- Setup ----
    const setup = () => {
      const lanes = 1;
      const perLane = 420;
      sim = new Traffic({ lanes, slotsPerLane: perLane, length: ROAD, runout: APPROACH, flow: 1650, seed: wide ? 11 : 5 });
      slots = sim.slots;
      data = new Float32Array(ROWS * slots * 4);
      for (let i = 0; i < data.length; i += 4) data[i] = -1e9;
      // History before the first frame. Run until the bottleneck's queue has formed and reaches down the
      // chart (when depends on the seeds, so wait for it, within a bound), then a chart's width more, with
      // one slowdown part way through: the opening chart shows a clear shockwave spreading upstream next
      // to the stop-and-go waves that formed on their own.
      const span = nowX / pxS;
      advance(WARMUP);
      while (sim.time < WARMUP * 3 && sim.slowTail() > ROAD * 0.62) advance(10);
      const end = sim.time + span * 0.9;
      advance(end - span * 0.5 - sim.time);
      sim.incident(ROAD * 0.3);
      advance(end - sim.time);
      writeLive();

      const gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: false,
        premultipliedAlpha: true,
        depth: false,
        stencil: false,
        powerPreference: "high-performance",
      });
      if (gl) g = initGL(gl);
      if (!g && !gl) ctx2d = canvas.getContext("2d");
      canvas.dataset.renderer = g ? "webgl2" : ctx2d ? "2d" : "none";
    };

    const layout = () => {
      const cr = canvas.getBoundingClientRect();
      const vh = Math.min(height, window.innerHeight || height);
      const ro = runoutEl?.getBoundingClientRect();
      y0 = ro ? ro.top - cr.top : vh - 40;
      // Wide: the chart fills the hero and the words sit in its top left margin. Narrow: the words take the
      // top of the screen, so the road starts beside the buttons and the whole chart reads below them.
      const cb = copy?.getBoundingClientRect();
      plotTop = wide || !cb ? 65 + 40 : Math.max(65 + 28, Math.min(cb.bottom - cr.top - 150, y0 - 260));
      nowX = width - (wide ? 92 : 50);
      pxM = Math.max(0.02, (y0 - plotTop) / ROAD);
      pxS = (V_IN * pxM) / SLOPE;
      if (nowX / pxS > (ROWS - 8) * DELTA) pxS = nowX / ((ROWS - 8) * DELTA);
      rate = (wide ? SCROLL_WIDE : SCROLL_NARROW) / pxS;
      runoutM = Math.max(50, (height - y0 - 6) / pxM);
      fadeX[0] = 0;
      fadeX[1] = width * (wide ? 0.22 : 0.2);
      top[0] = 52;
      top[1] = plotTop + 24;
      // Keep-outs: each part of the words on its own, so lines run on between and beside them.
      keep.fill(-1e5);
      const r = copy?.getBoundingClientRect();
      if (r) {
        const pad = wide ? 20 : 12;
        copyBox.set([r.left - cr.left - pad, r.top - cr.top - pad, r.right - cr.left + pad, r.bottom - cr.top + pad]);
        const parts = copy?.querySelectorAll<HTMLElement>("[data-keep]") ?? [];
        const range = document.createRange();
        let n = 0;
        for (const el of parts) {
          if (n >= KEEP_WORDS) break;
          // The text's own extent, not the block's: a short last line leaves room for lines beside it.
          range.selectNodeContents(el);
          const b = range.getBoundingClientRect();
          keep.set([b.left - cr.left - pad, b.top - cr.top - pad * 0.5, b.right - cr.left + pad, b.bottom - cr.top + pad * 0.5], n * 4);
          n++;
        }
      }

      const time: Axes["time"] = [];
      const stepMin = wide ? 2 : 1;
      for (let m = 0; ; m += stepMin) {
        const x = nowX - m * 60 * pxS;
        if (x < fadeX[1] * 0.7) break;
        time.push({ x, label: m === 0 ? "now" : `−${m} min` });
      }
      const pos: Axes["pos"] = [];
      for (let mi = 0; mi * MILE <= ROAD; mi++) pos.push({ y: y0 - mi * MILE * pxM, label: `${mi} mi` });
      setAxes((a) =>
        a && a.nowX === nowX && a.y0 === y0 && a.plotTop === plotTop && a.time.length === time.length && a.wide === wide
          ? a
          : { nowX, plotTop, y0, time, pos, wide },
      );
    };

    const resize = () => {
      const r = parent.getBoundingClientRect();
      width = Math.round(r.width);
      height = Math.round(r.height);
      if (width < 1 || height < 1) return;
      dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      wide = window.matchMedia("(min-width: 1024px)").matches;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      layout();
      if (!sim) setup();
      sync();
    };

    const onLost = (e: Event) => {
      e.preventDefault();
      lost = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      g = null;
    };
    const onRestored = () => {
      lost = false;
      const gl = canvas.getContext("webgl2");
      if (gl) g = initGL(gl);
      sync();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(parent);
    if (copy) ro.observe(copy);
    const io = new IntersectionObserver(
      ([e]) => {
        onScreen = e.isIntersecting;
        sync();
      },
      { threshold: 0 },
    );
    io.observe(canvas);
    const mo = new MutationObserver(() => {
      readTheme();
      if (!raf) paint();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", sync);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    resize();

    return () => {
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
      if (raf) cancelAnimationFrame(raf);
      if (stillQueued) cancelAnimationFrame(stillQueued);
      raf = 0;
      const gl = g?.gl;
      disposeGL();
      window.setTimeout(() => {
        if (!canvas.isConnected) gl?.getExtension("WEBGL_lose_context")?.loseContext();
      }, 0);
    };
  }, []);

  return (
    <>
      <canvas ref={ref} aria-hidden="true" className="absolute inset-0 block" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
        {axes ? (
          <>
            {/* Now: where the chart is being written. */}
            <div
              className="absolute w-px bg-line-strong"
              style={{ left: axes.nowX, top: axes.plotTop - 8, height: axes.y0 - axes.plotTop + 8 }}
            />
            {axes.pos.map((p) => (
              <div key={p.label} className="absolute flex items-center gap-1.5" style={{ left: axes.nowX, top: p.y - 8 }}>
                <span className="h-px w-1.5 bg-line-strong" />
                <span className="meta tabular leading-4">{p.label}</span>
              </div>
            ))}
            {axes.wide ? (
              <span className="meta absolute leading-4" style={{ left: axes.nowX + 8, top: axes.plotTop - 30 }}>
                position
              </span>
            ) : null}
            {axes.time.map((t, i) => (
              <div
                key={t.label}
                className="absolute flex flex-col items-center"
                style={{ left: t.x, top: axes.y0, transform: "translateX(-50%)" }}
              >
                <span className={i === 0 ? "h-2 w-px bg-line-strong" : "h-1.5 w-px bg-line-strong"} />
                <span className="meta tabular mt-1 leading-4 whitespace-nowrap">{t.label}</span>
              </div>
            ))}
            {axes.time.length > 1 ? (
              <span
                className="meta absolute leading-4"
                style={{
                  left: axes.time[axes.time.length - 1].x,
                  top: axes.y0 + 6,
                  transform: "translateX(calc(-100% - 2.75rem))",
                }}
              >
                time
              </span>
            ) : null}
          </>
        ) : null}
        <div ref={cursorRef} className="absolute top-0 left-0 opacity-0" style={{ transition: "opacity 150ms" }}>
          {axes ? (
            <div className="w-px bg-line-strong" style={{ marginTop: axes.plotTop - 8, height: axes.y0 - axes.plotTop + 8 }} />
          ) : null}
        </div>
        <div
          ref={tagRef}
          className="absolute top-0 left-0 flex w-24 flex-col opacity-0"
          style={{ transition: "opacity 150ms" }}
        >
          <span ref={speedRef} className="font-mono text-small tabular text-ink" />
          <span className="meta leading-4">simulated</span>
        </div>
        {Array.from({ length: MAX_TAGS }, (_, i) => (
          <div
            key={i}
            ref={(el) => {
              slowRefs.current[i] = el;
            }}
            className="absolute top-0 left-0 opacity-0"
          >
            <span className="meta absolute bottom-1.5 left-0 -translate-x-1/2 leading-4 whitespace-nowrap text-paint-ink">
              slowdown
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
