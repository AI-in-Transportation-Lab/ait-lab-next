"use client";

import { useEffect, useRef } from "react";
import { rng } from "./rng";
import {
  FULLSCREEN_VS,
  GLASS_FS,
  MAX_CARS,
  program,
  SCENE_FS,
  uniforms,
  WIPE_FS,
} from "./windshield-gl";

export type Weather = "clear" | "rain" | "fog";
export type Lighting = "day" | "dusk" | "dark";

type Rgb = [number, number, number];

const MAX_DPR = 2;
/** The road is drawn at no more than 1.5 device px per CSS px; the glass pass runs at the full ratio. */
const SCENE_DPR = 1.5;
/** Seconds for a wiped patch to fill back in. */
const REFILL = 1.05;
const NAV = 65;

const SCENE_U = [
  "uRes", "uDpr", "uHorizon", "uCx", "uF", "uCamH", "uCamU", "uK", "uTravel", "uGlassH", "uW", "uRain", "uFog",
  "uLight", "uBg", "uSurf", "uInk", "uAcc", "uHead", "uCars",
] as const;
const WIPE_U = ["uPrev", "uRes", "uSize", "uA", "uB", "uR", "uOn", "uDecay"] as const;
const GLASS_U = [
  "uScene", "uWipe", "uRes", "uSize", "uDpr", "uTime", "uRain", "uRun", "uScale", "uGlass", "uBow", "uWipeTexel",
  "uLineC", "uHi", "uShade", "uHaze", "uBlur",
] as const;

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

const css = (c: Rgb, a = 1) => `rgb(${Math.round(c[0] * 255)} ${Math.round(c[1] * 255)} ${Math.round(c[2] * 255)} / ${a})`;
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * The windshield hero's canvas. A road at night, dusk or day seen through the glass, drawn in WebGL2 from
 * the theme tokens. Rain beads on the glass and refracts the road; the pointer wipes the glass clear and the
 * drops come back within about a second. `weather` and `lighting` come from the real buttons in the hero.
 *
 * The windshield outline is drawn from the layout: its top sits under the nav, its bottom edge (the dash
 * line) sits just above `[data-ws-dash]`, and the horizon sits under `[data-ws-title]`. Outside the outline
 * the canvas is transparent, so the cabin is the page itself and the dashboard runs on into the next section.
 * Scrolling pulls the view back from the glass and drives the car on.
 *
 * Same discipline as the other canvas heroes: ResizeObserver sizing, pixel ratio capped at 2, runs only on
 * screen with the tab visible, follows the theme, window-level pointer, one still dry frame under reduced
 * motion, and a static 2D drawing without WebGL2.
 */
export default function WindshieldScene({ weather, lighting }: { weather: Weather; lighting: Lighting }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cond = useRef({ weather, lighting });
  const poke = useRef<() => void>(() => {});

  useEffect(() => {
    cond.current = { weather, lighting };
    poke.current();
  }, [weather, lighting]);

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    const section = canvas?.closest("section");
    if (!canvas || !parent || !section) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = colorReader();

    // ---- Theme ----
    const theme = {
      light: false,
      bg: [0.05, 0.05, 0.06] as Rgb,
      surf: [0.08, 0.09, 0.1] as Rgb,
      ink: [0.95, 0.95, 0.93] as Rgb,
      acc: [1, 0.78, 0.17] as Rgb,
      head: [0.95, 0.95, 0.93] as Rgb,
      line: [0.42, 0.44, 0.47] as Rgb,
      hi: [0.95, 0.95, 0.93] as Rgb,
      shade: [0.05, 0.05, 0.06] as Rgb,
      haze: [0.15, 0.15, 0.16] as Rgb,
    };
    const readTheme = () => {
      const root = document.documentElement;
      const cs = getComputedStyle(root);
      const v = (n: string) => cs.getPropertyValue(n).trim();
      theme.light = !root.classList.contains("dark");
      theme.bg = read(v("--bg"), theme.bg);
      theme.surf = read(v("--surface"), theme.surf);
      theme.ink = read(v("--ink"), theme.ink);
      theme.line = read(v("--line-strong"), theme.line);
      const paint = read(v("--paint"), [1, 0.78, 0.17]);
      const paintInk = read(v("--paint-ink"), paint);
      // In daylight the yellow fill is too pale on concrete, so the accent takes the midpoint with its ink.
      theme.acc = theme.light ? mixRgb(paint, paintInk, 0.5) : paint;
      theme.head = theme.ink;
      theme.hi = theme.light ? read(v("--raised"), [1, 1, 1]) : theme.ink;
      theme.haze = mixRgb(theme.surf, theme.ink, theme.light ? 0.06 : 0.12);
      theme.shade = theme.light ? mixRgb(theme.bg, theme.ink, 0.35) : theme.bg;
    };
    readTheme();

    // ---- Layout ----
    let width = 0;
    let height = 0;
    let dpr = 1;
    let sdpr = 1;
    const glass = new Float32Array(4); // top, bottom, inset at top, inset at bottom
    const bow = new Float32Array(3); // top bow, bottom bow, corner radius
    const glassUse = new Float32Array(4);
    const bowUse = new Float32Array(3);
    let horizon = 300;
    let focal = 1000;
    let dropScale = 1;
    let brush = 60;

    const measure = () => {
      const sr = canvas.getBoundingClientRect();
      const dash = section.querySelector<HTMLElement>("[data-ws-dash]");
      const title = section.querySelector<HTMLElement>("[data-ws-title]");
      const narrow = width < 640;
      const top = NAV + (narrow ? 4 : 10);
      const bottom = dash ? dash.getBoundingClientRect().top - sr.top - (narrow ? 8 : 14) : height * 0.72;
      glass[0] = top;
      glass[1] = Math.max(top + 160, bottom);
      glass[2] = narrow ? 14 : Math.min(150, width * 0.085);
      glass[3] = narrow ? 4 : Math.min(28, width * 0.016);
      const gh = glass[1] - glass[0];
      bow[0] = narrow ? 10 : Math.min(44, gh * 0.08);
      bow[1] = narrow ? 14 : Math.min(56, gh * 0.11);
      bow[2] = narrow ? 18 : 30;
      const tb = title ? title.getBoundingClientRect().bottom - sr.top : top + gh * 0.35;
      horizon = Math.min(glass[1] - gh * 0.42, Math.max(tb + (narrow ? 28 : 40), top + gh * 0.3));
      const roadH = glass[1] - horizon;
      focal = Math.max(width * 0.62, roadH * 2.6);
      dropScale = Math.max(0.72, Math.min(1.2, Math.min(width, gh * 1.8) / 1000));
      brush = narrow ? 46 : 64;
    };

    // ---- Conditions, eased toward the buttons' state ----
    const w = new Float32Array(3); // day, dusk, dark
    let rain = 0;
    let fog = 0;
    const target = () => {
      const { weather: wt, lighting: lt } = cond.current;
      return {
        day: lt === "day" ? 1 : 0,
        dusk: lt === "dusk" ? 1 : 0,
        dark: lt === "dark" ? 1 : 0,
        rain: wt === "rain" ? 1 : 0,
        fog: wt === "fog" ? 1 : 0,
      };
    };
    const settleConditions = () => {
      const t = target();
      w[0] = t.day;
      w[1] = t.dusk;
      w[2] = t.dark;
      rain = t.rain;
      fog = t.fog;
    };
    settleConditions();

    // ---- Traffic ----
    const rand = rng(20261129);
    type Car = { u: number; z: number; ahead: boolean; v: number };
    const cars: Car[] = [];
    for (let i = 0; i < 4; i++) cars.push({ u: -1.8, z: 60 + i * 110 + rand() * 60, ahead: false, v: 0 });
    for (let i = 0; i < 3; i++) cars.push({ u: 1.8, z: 70 + i * 120 + rand() * 40, ahead: true, v: 0 });
    for (const c of cars) if (c.ahead) c.v = -1 + rand() * 2;
    const carBuf = new Float32Array(MAX_CARS * 4);
    const order: Car[] = cars.slice();
    let travel = 0;
    let time = 0;

    const stepTraffic = (dt: number, speed: number) => {
      for (const c of cars) {
        if (!c.ahead) {
          c.z -= (speed + 21) * dt;
          if (c.z < 3) c.z = 380 + rand() * 160;
        } else {
          c.z += c.v * dt;
          if (c.z < 28 && c.v < 0) c.v = 1 + rand() * 2;
          if (c.z > 430) {
            c.z = 430;
            c.v = -0.5 - rand() * 1.5;
          }
          if (rand() < dt * 0.05) c.v = -1.5 + rand() * 3;
        }
      }
      // Keep the ones ahead from overlapping.
      const ahead = cars.filter((c) => c.ahead);
      ahead.sort((a, b) => a.z - b.z);
      for (let i = 1; i < ahead.length; i++) if (ahead[i].z - ahead[i - 1].z < 35) ahead[i].z = ahead[i - 1].z + 35;
    };
    const packCars = () => {
      order.sort((a, b) => b.z - a.z);
      for (let i = 0; i < MAX_CARS; i++) {
        const c = order[i];
        const o = i * 4;
        if (!c) {
          carBuf[o + 3] = 0;
          continue;
        }
        carBuf[o] = c.u;
        carBuf[o + 1] = c.z;
        carBuf[o + 2] = c.ahead ? 1 : 0;
        carBuf[o + 3] = 1;
      }
    };
    const bend = () => 0.00024 * Math.sin(travel / 900 + 1.1) + 0.00008;

    // ---- Pointer ----
    let clientX = -1e5;
    let clientY = -1e5;
    let lastX = -1e5;
    let lastY = -1e5;
    let moved = false;
    let mouseInside = false;
    let touchUntil = 0;
    const onMove = (e: PointerEvent) => {
      clientX = e.clientX;
      clientY = e.clientY;
      moved = true;
      const r = canvas.getBoundingClientRect();
      const inside = clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
      if (e.pointerType === "mouse") mouseInside = inside;
      else if (inside) touchUntil = performance.now() + 400;
    };
    // Lifting a finger fires pointerleave on <html>; only a mouse leaving ends the wiping.
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === "mouse") mouseInside = false;
    };

    // ---- WebGL2 ----
    type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number };
    type GL = {
      gl: WebGL2RenderingContext;
      scene: WebGLProgram;
      wipe: WebGLProgram;
      glass: WebGLProgram;
      us: ReturnType<typeof uniforms<typeof SCENE_U>>;
      uw: ReturnType<typeof uniforms<typeof WIPE_U>>;
      ug: ReturnType<typeof uniforms<typeof GLASS_U>>;
      vao: WebGLVertexArrayObject;
      sceneT: Target | null;
      wipeT: Target[];
      cur: number;
    };
    let g: GL | null = null;
    let lost = false;

    const makeTarget = (gl: WebGL2RenderingContext, tw: number, th: number, mips: boolean): Target => {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      const levels = mips ? Math.floor(Math.log2(Math.max(tw, th))) + 1 : 1;
      gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, tw, th);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fbo = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, null);
      return { tex, fbo, w: tw, h: th };
    };
    const dropTarget = (gl: WebGL2RenderingContext, t: Target | null) => {
      if (!t) return;
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fbo);
    };

    const initGL = (gl: WebGL2RenderingContext): GL | null => {
      try {
        const scene = program(gl, FULLSCREEN_VS, SCENE_FS);
        const wipe = program(gl, FULLSCREEN_VS, WIPE_FS);
        const glassP = program(gl, FULLSCREEN_VS, GLASS_FS);
        const vao = gl.createVertexArray()!;
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        return {
          gl,
          scene,
          wipe,
          glass: glassP,
          us: uniforms(gl, scene, SCENE_U),
          uw: uniforms(gl, wipe, WIPE_U),
          ug: uniforms(gl, glassP, GLASS_U),
          vao,
          sceneT: null,
          wipeT: [],
          cur: 0,
        };
      } catch (err) {
        console.warn("Windshield hero: WebGL2 setup failed, drawing a still frame instead.", err);
        return null;
      }
    };

    const sizeTargets = () => {
      if (!g) return;
      const { gl } = g;
      const sw = Math.max(1, Math.round(width * sdpr));
      const sh = Math.max(1, Math.round(height * sdpr));
      if (!g.sceneT || g.sceneT.w !== sw || g.sceneT.h !== sh) {
        dropTarget(gl, g.sceneT);
        g.sceneT = makeTarget(gl, sw, sh, true);
      }
      const ww = Math.max(1, Math.ceil(width / 4));
      const wh = Math.max(1, Math.ceil(height / 4));
      if (!g.wipeT.length || g.wipeT[0].w !== ww || g.wipeT[0].h !== wh) {
        for (const t of g.wipeT) dropTarget(gl, t);
        g.wipeT = [makeTarget(gl, ww, wh, false), makeTarget(gl, ww, wh, false)];
        g.cur = 0;
      }
    };

    const disposeGL = () => {
      if (!g) return;
      const { gl } = g;
      if (!gl.isContextLost()) {
        gl.deleteProgram(g.scene);
        gl.deleteProgram(g.wipe);
        gl.deleteProgram(g.glass);
        gl.deleteVertexArray(g.vao);
        dropTarget(gl, g.sceneT);
        for (const t of g.wipeT) dropTarget(gl, t);
      }
      g = null;
    };

    const still = () => reduce.matches;

    const renderGL = (wipeOn: boolean, ax: number, ay: number, bx: number, by: number, decay: number) => {
      if (!g || !g.sceneT) return;
      const { gl, us, uw, ug } = g;
      gl.bindVertexArray(g.vao);

      // 1. Scene.
      const st = g.sceneT;
      gl.bindFramebuffer(gl.FRAMEBUFFER, st.fbo);
      gl.viewport(0, 0, st.w, st.h);
      gl.useProgram(g.scene);
      gl.uniform2f(us.uRes, st.w, st.h);
      gl.uniform1f(us.uDpr, st.w / width);
      gl.uniform1f(us.uHorizon, horizon);
      gl.uniform1f(us.uCx, width / 2);
      gl.uniform1f(us.uF, focal);
      gl.uniform1f(us.uCamH, 1.25);
      gl.uniform1f(us.uCamU, 1.8);
      gl.uniform1f(us.uK, bend());
      gl.uniform1f(us.uTravel, travel);
      gl.uniform1f(us.uGlassH, glass[1] - glass[0]);
      gl.uniform3f(us.uW, w[0], w[1], w[2]);
      gl.uniform1f(us.uRain, rain);
      gl.uniform1f(us.uFog, fog);
      gl.uniform1f(us.uLight, theme.light ? 1 : 0);
      gl.uniform3fv(us.uBg, theme.bg);
      gl.uniform3fv(us.uSurf, theme.surf);
      gl.uniform3fv(us.uInk, theme.ink);
      gl.uniform3fv(us.uAcc, theme.acc);
      gl.uniform3fv(us.uHead, theme.head);
      gl.uniform4fv(us.uCars, carBuf);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (rain > 0.001) {
        gl.bindTexture(gl.TEXTURE_2D, st.tex);
        gl.generateMipmap(gl.TEXTURE_2D);
      }

      // 2. Wipe mask.
      const src = g.wipeT[g.cur];
      const dst = g.wipeT[1 - g.cur];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
      gl.viewport(0, 0, dst.w, dst.h);
      gl.useProgram(g.wipe);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform1i(uw.uPrev, 0);
      gl.uniform2f(uw.uRes, dst.w, dst.h);
      gl.uniform2f(uw.uSize, width, height);
      gl.uniform2f(uw.uA, ax, ay);
      gl.uniform2f(uw.uB, bx, by);
      gl.uniform1f(uw.uR, brush);
      gl.uniform1f(uw.uOn, wipeOn ? 1 : 0);
      gl.uniform1f(uw.uDecay, decay);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      g.cur = 1 - g.cur;

      // 3. Glass, to the screen.
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(g.glass);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, st.tex);
      gl.uniform1i(ug.uScene, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, dst.tex);
      gl.uniform1i(ug.uWipe, 1);
      gl.uniform2f(ug.uRes, canvas.width, canvas.height);
      gl.uniform2f(ug.uSize, width, height);
      gl.uniform1f(ug.uDpr, canvas.width / width);
      gl.uniform1f(ug.uTime, time);
      gl.uniform1f(ug.uRain, rain);
      gl.uniform1f(ug.uRun, still() ? 0 : 1);
      gl.uniform1f(ug.uScale, dropScale);
      gl.uniform4fv(ug.uGlass, glassUse);
      gl.uniform3fv(ug.uBow, bowUse);
      gl.uniform2f(ug.uWipeTexel, 1.5 / dst.w, 1.5 / dst.h);
      gl.uniform3fv(ug.uLineC, theme.line);
      gl.uniform3fv(ug.uHi, theme.hi);
      gl.uniform3fv(ug.uShade, theme.shade);
      gl.uniform3fv(ug.uHaze, theme.haze);
      gl.uniform1f(ug.uBlur, width < 640 ? 2.4 : 3.6);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindVertexArray(null);
    };

    // ---- 2D fallback: one still drawing of the same view. ----
    let ctx2d: CanvasRenderingContext2D | null = null;
    const render2d = () => {
      const c = ctx2d;
      if (!c) return;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const [top, bottom, insT, insB] = glassUse;
      const [bowT, bowB] = bowUse;
      const tone = (t: number) => css(mixRgb(theme.bg, theme.ink, t));
      const outline = () => {
        c.beginPath();
        const n = 48;
        for (let i = 0; i <= n; i++) {
          const x = insT + ((width - 2 * insT) * i) / n;
          const nx = (x - width / 2) / (width / 2);
          if (i === 0) c.moveTo(x, top + bowT * nx * nx);
          else c.lineTo(x, top + bowT * nx * nx);
        }
        for (let i = n; i >= 0; i--) {
          const x = insB + ((width - 2 * insB) * i) / n;
          const nx = (x - width / 2) / (width / 2);
          c.lineTo(x, bottom - bowB * nx * nx);
        }
        c.closePath();
      };
      c.save();
      outline();
      c.clip();
      const dark = w[2];
      const day = w[0];
      const skyT = day * 0.045 + w[1] * 0.02 + dark * 0.006;
      c.fillStyle = css(mixRgb(theme.surf, theme.ink, skyT));
      c.fillRect(0, 0, width, height);
      c.fillStyle = tone(day * 0.095 + w[1] * 0.04 + dark * 0.014);
      c.fillRect(0, horizon, width, height - horizon);
      // Road as a strip of quads toward the horizon.
      const k = bend();
      const proj = (u: number, z: number) => {
        const sc = focal / z;
        return [width / 2 + (u + k * z * z - 1.8) * sc, horizon + 1.25 * sc];
      };
      const reach = fog ? 40 : dark ? 60 : 400;
      const zMin = (1.25 * focal) / Math.max(1, bottom - horizon);
      c.fillStyle = tone(day * 0.17 + w[1] * 0.065 + dark * 0.026);
      c.beginPath();
      for (let z = zMin; z <= 600; z *= 1.08) {
        const [x, y] = proj(-3.75, z);
        if (z === zMin) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      for (let z = 600; z >= zMin; z /= 1.08) {
        const [x, y] = proj(3.75, z);
        c.lineTo(x, y);
      }
      c.fill();
      // A marking as a strip of thin quads, true to its width, fading with distance.
      const line = (u: number, color: string, dash: boolean) => {
        c.fillStyle = color;
        const half = dash ? 0.07 : 0.075;
        let z = dash ? Math.ceil(zMin / 12) * 12 : zMin;
        while (z < reach) {
          const z1 = dash ? z + 3 : z * 1.05 + 0.2;
          const [ax, ay] = proj(u - half, z);
          const [bx, by] = proj(u + half, z);
          const [cx, cy] = proj(u + half, z1 + (dash ? 0 : 0.05));
          const [dx, dy] = proj(u - half, z1 + (dash ? 0 : 0.05));
          c.globalAlpha = Math.max(0, 1 - z / reach);
          c.beginPath();
          c.moveTo(ax, ay);
          c.lineTo(bx, by);
          c.lineTo(cx, cy);
          c.lineTo(dx, dy);
          c.closePath();
          c.fill();
          z = dash ? z + 12 : z1;
        }
        c.globalAlpha = 1;
      };
      line(3.6, tone(0.7), false);
      line(-3.6, tone(0.7), false);
      line(0, css(theme.acc), true);
      c.restore();
      outline();
      c.lineJoin = "round";
      c.strokeStyle = css(theme.line);
      c.lineWidth = 2;
      c.stroke();
    };

    // ---- Loop ----
    let raf = 0;
    let last = 0;
    let onScreen = false;
    let scroll = 0;

    const applyScroll = () => {
      const r = section.getBoundingClientRect();
      scroll = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height * 0.75)));
      const s = still() ? 0 : scroll;
      // Pull back from the glass: the pillars and roof come in, the outline rounds.
      glassUse[0] = glass[0] + s * 24;
      glassUse[1] = glass[1];
      glassUse[2] = glass[2] + s * Math.min(90, width * 0.06);
      glassUse[3] = glass[3] + s * Math.min(60, width * 0.04);
      bowUse[0] = bow[0] + s * 16;
      bowUse[1] = bow[1] + s * 12;
      bowUse[2] = bow[2] + s * 18;
    };

    const paint = (wipeOn = false, decay = 0) => {
      packCars();
      applyScroll();
      if (g) {
        const r = canvas.getBoundingClientRect();
        const bx = clientX - r.left;
        const by = clientY - r.top;
        const ax = lastX < -1e4 ? bx : lastX - r.left;
        const ay = lastY < -1e4 ? by : lastY - r.top;
        renderGL(wipeOn, ax, ay, bx, by, decay);
      } else render2d();
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(1 / 30, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      time += dt;
      const t = target();
      const e = 1 - Math.exp(-dt * 2.2);
      w[0] += (t.day - w[0]) * e;
      w[1] += (t.dusk - w[1]) * e;
      w[2] += (t.dark - w[2]) * e;
      rain += (t.rain - rain) * e;
      fog += (t.fog - fog) * e;
      const speed = 24 * (1 - 0.2 * rain - 0.35 * fog - 0.1 * w[2]) * (1 + scroll * 1.5);
      travel += speed * dt;
      stepTraffic(dt, speed);
      const active = mouseInside || now < touchUntil;
      paint(active && moved, dt / REFILL);
      moved = false;
      lastX = clientX;
      lastY = clientY;
    };

    const running = () => onScreen && !document.hidden && !reduce.matches && width > 0 && !lost && !!g;
    const sync = () => {
      if (running()) {
        if (!raf) {
          last = 0;
          raf = requestAnimationFrame(frame);
        }
      } else {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        if (width > 0 && !lost) {
          settleConditions();
          paint();
        }
      }
    };
    poke.current = () => {
      if (!raf) sync();
    };

    const resize = () => {
      const r = parent.getBoundingClientRect();
      width = Math.round(r.width);
      height = Math.round(r.height);
      if (width < 1 || height < 1) return;
      dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      sdpr = Math.min(SCENE_DPR, dpr);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      if (!g && !ctx2d) setup();
      sizeTargets();
      measure();
      if (raf) return;
      sync();
    };

    const setup = () => {
      const gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: false,
        premultipliedAlpha: true,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false,
      });
      if (gl) g = initGL(gl);
      if (!gl) ctx2d = canvas.getContext("2d");
      canvas.dataset.renderer = g ? "webgl2" : ctx2d ? "2d" : "none";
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
      sizeTargets();
      sync();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(parent);
    const dashEl = section.querySelector("[data-ws-dash]");
    if (dashEl) ro.observe(dashEl);
    const titleEl = section.querySelector("[data-ws-title]");
    if (titleEl) ro.observe(titleEl);
    const io = new IntersectionObserver(
      ([en]) => {
        onScreen = en.isIntersecting;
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
    window.addEventListener("pointerdown", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", sync);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    resize();

    return () => {
      poke.current = () => {};
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", sync);
      reduce.removeEventListener("change", sync);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      const gl = g?.gl;
      disposeGL();
      window.setTimeout(() => {
        if (!canvas.isConnected) gl?.getExtension("WEBGL_lose_context")?.loseContext();
      }, 0);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="absolute inset-0 block" />;
}
