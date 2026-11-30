"use client";

import { useEffect, useRef } from "react";
import { buildNetwork, KIND, type PointCloud } from "./points-network";
import {
  DRAW_FS,
  DRAW_VS,
  lookAtOrigin,
  MAX_RIPPLES,
  multiply,
  perspective,
  program,
  projectPoint,
  rotateZ,
  UPDATE_FS,
  UPDATE_VS,
} from "./points-gl";

const MAX_DPR = 2;
/**
 * Camera: a low view up freeway A, so it runs from the vanishing point down past the fold. Elevation above
 * the ground plane, distance, field of view, and the network's base heading (a few degrees off axis, so the
 * cross does not read as a target).
 */
const PITCH = (25 * Math.PI) / 180;
const DIST = 3.6;
const FOV = (34 * Math.PI) / 180;
const YAW = (-7 * Math.PI) / 180;
/** How far the camera travels toward the interchange as the hero scrolls away (world units). */
const DOLLY = 0.7;
/** Slow sway of the heading while idle, so the raised ramps shift against the ground. */
const SWAY = (2.2 * Math.PI) / 180;
/** Radius of the interchange core, fitted to the free part of the hero. */
const CORE = 0.66;

type Rgb = [number, number, number];
type Theme = { ink: Rgb; accent: Rgb; light: boolean };

type Uniforms = Record<string, WebGLUniformLocation | null>;
const NAMES = [
  "uMVP",
  "uZoom",
  "uShift",
  "uSize",
  "uIntro",
  "uTime",
  "uPointer",
  "uRipples",
  "uDt",
  "uHole",
  "uDpr",
  "uDepthRef",
  "uInk",
  "uAccent",
  "uAlpha",
  "uKeep",
  "uFeather",
  "uLight",
  "uFade",
  "uFar",
] as const;
/** Depth (relative to the interchange) where far points are gone, and where they are whole. */
const FAR: [number, number] = [0.56, 0.8];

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

/**
 * The points hero's canvas: a stack interchange drawn in about 130,000 points that fall into place on
 * load. The pointer pushes points aside and relights them; the hole heals with a wobble when it moves on.
 * A click or tap sends a ripple through the field. Cars run as lit dashes along the lanes.
 *
 * The camera sits low, looking up freeway A, and the interchange is fitted under the words. Below the
 * first screen the hero runs on for a few rems: there the points thin out one by one (each has its own
 * threshold), as they do toward the horizon and the sides, so the field ends in the page color with no
 * edge. Scrolling the hero away carries the camera forward up the freeway.
 *
 * Same discipline as CanvasStage: sized by ResizeObserver, pixel ratio capped at 2, runs only on screen
 * with the tab visible, follows the theme class, tracks the pointer on the window (the canvas takes no
 * pointer events), one still frame under reduced motion, and a static 2D drawing without WebGL2.
 */
export default function PointsScene() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;
    const section = canvas.closest("section");
    const copy = section?.querySelector<HTMLElement>("[data-points-copy]") ?? null;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = colorReader();

    let width = 0;
    let height = 0;
    let dpr = 1;
    let wide = true;
    let cloud: PointCloud | null = null;

    // Camera and fit, recomputed on resize. The heading sways per frame.
    const proj = new Float32Array(16);
    const view = new Float32Array(16);
    const vp = new Float32Array(16);
    const model = new Float32Array(16);
    const mvp = new Float32Array(16);
    const tmp = new Float32Array(3);
    let zoom = 1;
    let shiftX = 0;
    let shiftY = 0;
    let depthRef = 1;
    const keep = new Float32Array(4);
    let feather = 200;
    let hole = 64;
    const fade = new Float32Array(2);
    let dolly = 0;

    const theme: Theme = { ink: [1, 1, 1], accent: [1, 0.78, 0.17], light: false };
    const readTheme = () => {
      const root = document.documentElement;
      const cs = getComputedStyle(root);
      theme.light = !root.classList.contains("dark");
      theme.ink = read(cs.getPropertyValue("--ink").trim(), theme.light ? [0.06, 0.07, 0.07] : [0.95, 0.95, 0.93]);
      // In daylight the yellow fill is too pale for points on concrete and the accent ink alone reads brown,
      // so relit points take the midpoint of the two: a deep sign yellow that still holds contrast.
      const paint = read(cs.getPropertyValue("--paint").trim(), [1, 0.78, 0.17]);
      const paintInk = read(cs.getPropertyValue("--paint-ink").trim(), paint);
      theme.accent = theme.light
        ? [(paint[0] + paintInk[0]) / 2, (paint[1] + paintInk[1]) / 2, (paint[2] + paintInk[2]) / 2]
        : paint;
    };
    readTheme();

    // World to camera: the heading, then the world slides toward the camera by `dolly`.
    const camera = (yaw: number, dolly: number) => {
      rotateZ(model, yaw);
      model[13] = -dolly;
      multiply(mvp, vp, model);
    };

    const fit = () => {
      const aspect = width / Math.max(1, height);
      perspective(proj, FOV, aspect, 0.1, 40);
      lookAtOrigin(view, 0, -DIST * Math.cos(PITCH), DIST * Math.sin(PITCH));
      multiply(vp, proj, view);
      camera(YAW, 0);
      // Bounding box of the core ring in NDC, before any zoom.
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        projectPoint(tmp, mvp, Math.cos(a) * CORE, Math.sin(a) * CORE, 0);
        const x = tmp[0] / tmp[2];
        const y = tmp[1] / tmp[2];
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
      projectPoint(tmp, mvp, 0, 0, 0);
      depthRef = tmp[2];
      const bw = ((maxX - minX) / 2) * width;
      const bh = ((maxY - minY) / 2) * height;

      // Free area: below the words, inside the first screen. The rest of the hero is the run-out, where the
      // freeway carries on down and the points thin out into the page.
      const cr = canvas.getBoundingClientRect();
      const r = copy?.getBoundingClientRect();
      const vh = Math.min(height, window.innerHeight || height);
      const copyBottom = r ? r.bottom - cr.top : vh * 0.45;
      const top = copyBottom + (wide ? 28 : 20);
      const bottom = vh - (wide ? 20 : 8);
      const th = Math.max(120, bottom - top);
      const tw = wide ? Math.min(width * 0.92, 1280) : width * 1.15;
      zoom = Math.min(tw / bw, th / bh);
      const tx = 0;
      const ty = 1 - ((top + th * 0.5) / height) * 2;
      shiftX = tx - ((minX + maxX) / 2) * zoom;
      shiftY = ty - ((minY + maxY) / 2) * zoom;
      if (r) {
        const pad = wide ? 28 : 16;
        keep.set([r.left - cr.left - pad, r.top - cr.top - pad, r.right - cr.left + pad, copyBottom + pad * 0.5]);
      } else keep.set([-1e5, -1e5, 1e5, vh * 0.45]);
      feather = wide ? 120 : 64;
      hole = wide ? 64 : 52;
      // Bottom dissolve: starts near the bottom of the first screen and is complete just above the hero's edge.
      fade[0] = Math.min(vh - (wide ? 40 : 30), height - 200);
      fade[1] = height - 12;
    };

    // Pointer, in client px; converted to canvas px each frame so scrolling keeps it true.
    let clientX = -1e5;
    let clientY = -1e5;
    let mouseInside = false;
    let tapUntil = 0;
    let presence = 0;
    const pointer = new Float32Array(3);
    const ripples = new Float32Array(MAX_RIPPLES * 4);
    let rippleNext = 0;
    let time = 0;
    let intro = 0;
    let lastExcite = -1e9;

    const interactive = (t: EventTarget | null) =>
      t instanceof Element && !!t.closest("a, button, input, select, textarea, label, [role='button'], [data-no-ripple]");

    const onMove = (e: PointerEvent) => {
      clientX = e.clientX;
      clientY = e.clientY;
      const r = canvas.getBoundingClientRect();
      const inside = clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
      if (e.pointerType === "mouse") mouseInside = inside;
    };
    const onDown = (e: PointerEvent) => {
      onMove(e);
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      if (x < 0 || y < 0 || x > r.width || y > r.height || reduce.matches) return;
      if (e.pointerType !== "mouse") tapUntil = performance.now() + 650;
      if (interactive(e.target)) return;
      const i = rippleNext * 4;
      ripples[i] = x;
      ripples[i + 1] = y;
      ripples[i + 2] = time;
      ripples[i + 3] = 1;
      rippleNext = (rippleNext + 1) % MAX_RIPPLES;
      lastExcite = time;
      kick();
    };
    const onLeave = () => {
      mouseInside = false;
    };

    // ---- WebGL2 ----
    type GL = {
      gl: WebGL2RenderingContext;
      update: WebGLProgram;
      draw: WebGLProgram;
      uu: Uniforms;
      ud: Uniforms;
      buffers: WebGLBuffer[];
      state: WebGLBuffer[];
      vaos: WebGLVertexArrayObject[];
      tf: WebGLTransformFeedback;
      cur: number;
    };
    let g: GL | null = null;
    let lost = false;

    const initGL = (gl: WebGL2RenderingContext, pc: PointCloud): GL | null => {
      try {
        const update = program(gl, UPDATE_VS, UPDATE_FS, ["vState"]);
        const draw = program(gl, DRAW_VS, DRAW_FS);
        const loc = (p: WebGLProgram) => {
          const u: Uniforms = {};
          for (const n of NAMES) u[n] = gl.getUniformLocation(p, n);
          return u;
        };
        const posBuf = gl.createBuffer();
        const infoBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
        gl.bufferData(gl.ARRAY_BUFFER, pc.pos, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, infoBuf);
        gl.bufferData(gl.ARRAY_BUFFER, pc.info, gl.STATIC_DRAW);
        const zeros = new Float32Array(pc.count * 4);
        const state = [gl.createBuffer(), gl.createBuffer()];
        for (const b of state) {
          gl.bindBuffer(gl.ARRAY_BUFFER, b);
          gl.bufferData(gl.ARRAY_BUFFER, zeros, gl.DYNAMIC_COPY);
        }
        const vaos = state.map((b) => {
          const vao = gl.createVertexArray();
          gl.bindVertexArray(vao);
          gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
          gl.enableVertexAttribArray(0);
          gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, infoBuf);
          gl.enableVertexAttribArray(1);
          gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, b);
          gl.enableVertexAttribArray(2);
          gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
          return vao;
        });
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        const tf = gl.createTransformFeedback();
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.clearColor(0, 0, 0, 0);
        return {
          gl,
          update,
          draw,
          uu: loc(update),
          ud: loc(draw),
          buffers: [posBuf, infoBuf],
          state,
          vaos,
          tf,
          cur: 0,
        };
      } catch (err) {
        console.warn("Points hero: WebGL2 setup failed, drawing a still frame instead.", err);
        return null;
      }
    };

    const disposeGL = () => {
      if (!g) return;
      const { gl } = g;
      if (!gl.isContextLost()) {
        gl.deleteProgram(g.update);
        gl.deleteProgram(g.draw);
        for (const b of g.buffers) gl.deleteBuffer(b);
        for (const b of g.state) gl.deleteBuffer(b);
        for (const v of g.vaos) gl.deleteVertexArray(v);
        gl.deleteTransformFeedback(g.tf);
      }
      g = null;
    };

    const common = (gl: WebGL2RenderingContext, u: Uniforms) => {
      gl.uniformMatrix4fv(u.uMVP, false, mvp);
      gl.uniform1f(u.uZoom, zoom);
      gl.uniform2f(u.uShift, shiftX, shiftY);
      gl.uniform2f(u.uSize, width, height);
      gl.uniform1f(u.uIntro, intro);
      gl.uniform1f(u.uTime, time);
      gl.uniform3fv(u.uPointer, pointer);
      gl.uniform4fv(u.uRipples, ripples);
    };

    const simulate = (dt: number) => {
      if (!g) return;
      const { gl, uu } = g;
      gl.useProgram(g.update);
      common(gl, uu);
      gl.uniform1f(uu.uDt, dt);
      gl.uniform1f(uu.uHole, hole);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.bindVertexArray(g.vaos[g.cur]);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, g.tf);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, g.state[1 - g.cur]);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS, 0, cloud!.count);
      gl.endTransformFeedback();
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      gl.disable(gl.RASTERIZER_DISCARD);
      g.cur = 1 - g.cur;
    };

    const render = () => {
      if (!g || !cloud) return;
      const { gl, ud } = g;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(g.draw);
      common(gl, ud);
      gl.uniform1f(ud.uDpr, dpr);
      gl.uniform1f(ud.uDepthRef, depthRef);
      gl.uniform3f(ud.uInk, theme.ink[0], theme.ink[1], theme.ink[2]);
      gl.uniform3f(ud.uAccent, theme.accent[0], theme.accent[1], theme.accent[2]);
      gl.uniform1f(ud.uAlpha, theme.light ? 0.92 : 0.9);
      gl.uniform4fv(ud.uKeep, keep);
      gl.uniform1f(ud.uFeather, feather);
      gl.uniform1f(ud.uLight, theme.light ? 1 : 0);
      gl.uniform2fv(ud.uFade, fade);
      gl.uniform2f(ud.uFar, FAR[0], FAR[1]);
      gl.bindVertexArray(g.vaos[g.cur]);
      gl.drawArrays(gl.POINTS, 0, cloud.count);
      gl.bindVertexArray(null);
    };

    // ---- 2D fallback: one settled frame, every other point. ----
    let ctx2d: CanvasRenderingContext2D | null = null;
    const ALPHA_2D: Record<number, number> = {
      [KIND.ground]: 0.18,
      [KIND.edge]: 0.7,
      [KIND.dash]: 0.55,
      [KIND.fill]: 0.25,
      [KIND.car]: 0,
      [KIND.pier]: 0.38,
      [KIND.roof]: 0.4,
    };
    const render2d = () => {
      if (!ctx2d || !cloud) return;
      const c = ctx2d;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const [r, gg, b] = theme.ink.map((v) => Math.round(v * 255));
      c.fillStyle = `rgb(${r} ${gg} ${b})`;
      const { pos, info, count } = cloud;
      for (let i = 0; i < count; i += 2) {
        const a = ALPHA_2D[info[i * 4]] * (info[i * 4] === KIND.ground ? 1 : Math.min(1, info[i * 4 + 3]));
        if (!a) continue;
        projectPoint(tmp, mvp, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
        if (tmp[2] <= 0) continue;
        const nx = (tmp[0] / tmp[2]) * zoom + shiftX;
        const ny = (tmp[1] / tmp[2]) * zoom + shiftY;
        const x = (nx * 0.5 + 0.5) * width;
        const y = (0.5 - ny * 0.5) * height;
        if (x < 0 || y < 0 || x > width || y > height) continue;
        // Same thinning as the shader: far points and the run-out drop out by their seed.
        const depth = depthRef / tmp[2];
        const far = Math.min(1, Math.max(0, (depth - FAR[0]) / (FAR[1] - FAR[0])));
        const low = Math.min(1, Math.max(0, (y - fade[0]) / (fade[1] - fade[0])));
        const px = pos[i * 3];
        const py = Math.max(0, pos[i * 3 + 1]);
        const reach = Math.min(1, Math.max(0, (Math.hypot(px, py) - 1.35) / 1.1));
        const thin = Math.max(1 - far, low, reach);
        if (info[i * 4 + 2] < thin) continue;
        const dx = Math.max(keep[0] - x, x - keep[2]);
        const dy = Math.max(keep[1] - y, y - keep[3]);
        const sd = Math.max(dx, dy);
        const k = Math.min(1, Math.max(0, sd / feather));
        c.globalAlpha = a * k * (1 - thin * 0.5) * 0.9;
        if (c.globalAlpha < 0.01) continue;
        c.fillRect(x, y, 1.5, 1.5);
      }
      c.globalAlpha = 1;
    };

    // ---- Loop ----
    let raf = 0;
    let last = 0;
    let onScreen = false;

    const paint = () => {
      if (g) render();
      else render2d();
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(1 / 30, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      time += dt;
      intro += dt;

      if (tapUntil && now > tapUntil) tapUntil = 0;
      const active = mouseInside || tapUntil > 0;
      // Fast in, faster out: the hole snaps shut and the springs carry the wobble.
      presence += ((active ? 1 : 0) - presence) * (1 - Math.exp(-dt * (active ? 9 : 14)));
      const r = canvas.getBoundingClientRect();
      pointer[0] = clientX - r.left;
      pointer[1] = clientY - r.top;
      pointer[2] = presence;
      if (active) lastExcite = time;

      // Scrolling the hero away carries the camera forward, up the freeway toward the interchange.
      const vh = window.innerHeight || height;
      const travel = Math.min(1, Math.max(0, -r.top / vh));
      dolly += (DOLLY * travel * (2 - travel) - dolly) * (1 - Math.exp(-dt * 10));
      camera(YAW + Math.sin(time * 0.07) * SWAY, dolly);

      if (g && time - lastExcite < 4.5) {
        const n = dt > 1 / 50 ? 2 : 1;
        for (let i = 0; i < n; i++) simulate(dt / n);
      }
      paint();
    };

    const running = () => onScreen && !document.hidden && !reduce.matches && width > 0 && !lost && !!g;
    const kick = () => {
      if (running() && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    };
    const sync = () => {
      if (running()) kick();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (!raf && width > 0 && !lost) {
        // Still frame: settled, no pointer, cars where they are.
        if (reduce.matches || !g) {
          intro = 10;
          pointer[2] = 0;
        }
        camera(YAW + Math.sin(time * 0.07) * SWAY, reduce.matches ? 0 : dolly);
        paint();
      }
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
      if (!cloud) setup();
      fit();
      sync();
    };

    const setup = () => {
      cloud = buildNetwork(width < 640 ? 0.6 : width < 1024 ? 0.8 : 1);
      const gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: false,
        premultipliedAlpha: true,
        depth: false,
        stencil: false,
        powerPreference: "high-performance",
      });
      if (gl) g = initGL(gl, cloud);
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
      if (gl && cloud) g = initGL(gl, cloud);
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
      raf = 0;
      const gl = g?.gl;
      disposeGL();
      // Free the context once the canvas is really gone. A remount of the same canvas (React's dev double
      // effect) gets the same context back, so it must not be lost in that case.
      window.setTimeout(() => {
        if (!canvas.isConnected) gl?.getExtension("WEBGL_lose_context")?.loseContext();
      }, 0);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="absolute inset-0 block" />;
}
