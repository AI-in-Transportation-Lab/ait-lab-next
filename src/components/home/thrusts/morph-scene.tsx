"use client";

import type { MotionValue } from "motion/react";
import { useEffect, useRef } from "react";
import { buildForms, CAMERAS, FORMS, ROLE, type FormCamera, type MorphCloud } from "./morph-forms";
import { colorReader, FS, multiply, orbit, perspective, program, projectPoint, VS } from "./morph-gl";

const MAX_DPR = 2;
const FOV = (30 * Math.PI) / 180;
const NAMES = [
  "uMVP",
  "uFit",
  "uShift",
  "uSize",
  "uFrom",
  "uT",
  "uDir",
  "uLocal",
  "uPointer",
  "uInk",
  "uAccent",
  "uDpr",
  "uKeepA",
  "uKeepB",
  "uFeather",
  "uFade",
  "uAlpha",
  "uPx",
] as const;

type Rgb = [number, number, number];
/** Per form: zoom and NDC shift that fit it beside its thrust's words, depth reference, and the words' px rect. */
type Fit = { zoom: number; sx: number; sy: number; depth: number; keep: Float32Array };
const NO_KEEP = new Float32Array([-1e5, -1e5, -1e5, -1e5]);

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The scroll position as forms: where the morph between `from` and `from + 1` stands, and each form's own progress. */
function phase(m: number) {
  const mm = Math.min(FORMS - 1, Math.max(0, m));
  const from = Math.min(FORMS - 2, Math.floor(mm));
  const f = mm - from;
  // The morph runs over the middle of the gap between two thrusts, finishing a little before the next
  // thrust reaches the reading line, so that form has time to play out (see `shade` in morph-gl.ts).
  const t = clamp01((f - 0.18) / 0.6);
  // How far the reader is through a form: 0 as it arrives, 1 as it is about to leave.
  const local = (k: number) => clamp01((m - k + 0.45) / 0.8);
  return { from, t, la: local(from), lb: local(from + 1) };
}

/**
 * The thrusts stage's canvas: one cloud of points that takes four forms in turn as the reader scrolls
 * through the four thrusts (a network resolving into its weighted paths, a LiDAR scan around an automated
 * vehicle, a pedestrian inside nested envelopes, data layers settling onto a rural road to pick the curve
 * to treat). The
 * scroll position arrives as `morph` (0 at the first thrust, 3 at the last). Nothing moves on its own:
 * frames are drawn only when the scroll, the pointer, the size or the theme changes.
 *
 * Same discipline as the heroes: sized by ResizeObserver, pixel ratio capped at 2, drawn only on screen
 * with the tab visible, theme colors read from the CSS variables, the form snaps without transitions
 * under reduced motion, and without WebGL2 a 2D canvas draws the nearest form.
 */
export default function MorphScene({ morph }: { morph: MotionValue<number> }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;
    const root = canvas.closest<HTMLElement>("[data-thrusts]");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = colorReader();

    let width = 0;
    let height = 0;
    let dpr = 1;
    let wide = true;
    let cloud: MorphCloud | null = null;

    const proj = new Float32Array(16);
    const view = new Float32Array(16);
    const mvp = new Float32Array(16);
    const tmp = new Float32Array(3);
    const fits: Fit[] = [];
    const fade = new Float32Array(4);

    const theme = { ink: [1, 1, 1] as Rgb, accent: [1, 0.78, 0.17] as Rgb, light: false };
    const readTheme = () => {
      const el = document.documentElement;
      const cs = getComputedStyle(el);
      theme.light = !el.classList.contains("dark");
      theme.ink = read(cs.getPropertyValue("--ink").trim(), theme.light ? [0.06, 0.07, 0.07] : [0.95, 0.95, 0.93]);
      const paint = read(cs.getPropertyValue("--paint").trim(), [1, 0.78, 0.17]);
      const paintInk = read(cs.getPropertyValue("--paint-ink").trim(), paint);
      // Pale yellow points vanish on concrete and the accent ink alone reads brown: daylight takes the midpoint.
      theme.accent = theme.light
        ? [(paint[0] + paintInk[0]) / 2, (paint[1] + paintInk[1]) / 2, (paint[2] + paintInk[2]) / 2]
        : paint;
    };
    readTheme();

    const setCamera = (c: FormCamera, yawOffset = 0, pitchOffset = 0) => {
      orbit(view, c.yaw + yawOffset, c.pitch + pitchOffset, c.dist, c.lookZ);
      multiply(mvp, proj, view);
    };

    /**
     * Per form: the zoom and shift that fit it into the free part of the stage, measured from its points.
     * Wide: the side of the stage opposite its thrust's words (the words alternate sides). Narrow: the
     * whole stage, which sits above the words.
     */
    const fit = () => {
      if (!cloud) return;
      perspective(proj, FOV, width / Math.max(1, height), 0.1, 40);
      const cols = root ? Array.from(root.querySelectorAll<HTMLElement>("[data-thrusts-col]")) : [];
      const cr = canvas.getBoundingClientRect();
      fade.set(wide ? [0, height * 0.12, height * 0.86, height] : [0, height * 0.03, height * 0.97, height]);
      const step = Math.max(1, Math.floor(cloud.count / 3000));
      for (let k = 0; k < FORMS; k++) {
        let left = 16;
        let right = width - 16;
        let top = height * 0.04;
        let bottom = height * 0.96;
        let keep = NO_KEEP;
        const col = cols[k];
        if (wide && col) {
          const r = col.getBoundingClientRect();
          const l = r.left - cr.left;
          const rr = r.right - cr.left;
          if ((l + rr) / 2 < width / 2) {
            left = rr + 40;
            right = width - 32;
          } else {
            left = 32;
            right = l - 40;
          }
          keep = new Float32Array([l - 24, -1e5, rr + 24, 1e5]);
          top = height * 0.12;
          bottom = height * 0.88;
        }
        const tw = Math.max(80, right - left);
        const th = Math.max(80, bottom - top);
        setCamera(CAMERAS[k]);
        const pos = cloud.pos[k];
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < cloud.count; i += step) {
          projectPoint(tmp, mvp, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
          if (tmp[2] <= 0) continue;
          const x = tmp[0] / tmp[2];
          const y = tmp[1] / tmp[2];
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
        projectPoint(tmp, mvp, 0, 0, CAMERAS[k].lookZ);
        const bw = ((maxX - minX) / 2) * width;
        const bh = ((maxY - minY) / 2) * height;
        const zoom = Math.min(tw / bw, th / bh);
        const cx = ((left + right) / 2 / width) * 2 - 1;
        const cy = 1 - ((top + bottom) / 2 / height) * 2;
        fits[k] = {
          zoom,
          sx: cx - ((minX + maxX) / 2) * zoom,
          sy: cy - ((minY + maxY) / 2) * zoom,
          depth: tmp[2],
          keep,
        };
      }
    };

    // Pointer, eased: a probe on the cloud and a small turn of the camera toward it.
    let clientX = -1e5;
    let clientY = -1e5;
    let inside = false;
    let presence = 0;
    let lookX = 0;
    let lookY = 0;
    const pointer = new Float32Array(3);
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      clientX = e.clientX;
      clientY = e.clientY;
      const r = canvas.getBoundingClientRect();
      inside = clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
      kick();
    };
    const onLeave = () => {
      inside = false;
      kick();
    };

    // ---- WebGL2 ----
    type GL = {
      gl: WebGL2RenderingContext;
      prog: WebGLProgram;
      u: Record<string, WebGLUniformLocation | null>;
      buffers: WebGLBuffer[];
      vao: WebGLVertexArrayObject;
    };
    let g: GL | null = null;
    let lost = false;

    const initGL = (gl: WebGL2RenderingContext, c: MorphCloud): GL | null => {
      try {
        const prog = program(gl, VS, FS);
        const u: GL["u"] = {};
        for (const n of NAMES) u[n] = gl.getUniformLocation(prog, n);
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        const buffers: WebGLBuffer[] = [];
        const attach = (loc: number, data: Float32Array, size: number) => {
          const b = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, b);
          gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
          buffers.push(b);
        };
        c.pos.forEach((p, k) => attach(k, p, 3));
        attach(4, c.weight, 4);
        attach(5, c.role, 4);
        attach(6, c.seed, 1);
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.clearColor(0, 0, 0, 0);
        return { gl, prog, u, buffers, vao };
      } catch (err) {
        console.warn("Thrusts stage: WebGL2 setup failed, drawing with 2D instead.", err);
        return null;
      }
    };

    const disposeGL = () => {
      if (!g) return;
      const { gl } = g;
      if (!gl.isContextLost()) {
        gl.deleteProgram(g.prog);
        for (const b of g.buffers) gl.deleteBuffer(b);
        gl.deleteVertexArray(g.vao);
      }
      g = null;
    };

    /** Camera, zoom and shift for the current scroll position; returns the morph phase. */
    const pose = () => {
      const raw = morph.get();
      const m = reduce.matches ? Math.round(Math.min(FORMS - 1, Math.max(0, raw))) : raw;
      const ph = phase(m);
      const e = smooth(ph.t);
      const a = CAMERAS[ph.from];
      const b = CAMERAS[ph.from + 1];
      // While the reader stays with a form, the camera drifts round it a little, so it reads as a volume.
      const drift = reduce.matches ? 0 : lerp(ph.la - 0.5, ph.lb - 0.5, e) * 0.22;
      const cam: FormCamera = {
        yaw: lerp(a.yaw, b.yaw, e) + drift,
        pitch: lerp(a.pitch, b.pitch, e),
        dist: lerp(a.dist, b.dist, e),
        lookZ: lerp(a.lookZ, b.lookZ, e),
      };
      setCamera(cam, lookX * 0.07, lookY * 0.035);
      const fa = fits[ph.from];
      const fb = fits[ph.from + 1];
      return { ...ph, fa, fb, dir: fb.sx >= fa.sx ? 1 : -1 };
    };

    const render = () => {
      if (!g || !cloud || !fits.length) return;
      const { gl, u } = g;
      const p = pose();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(g.prog);
      gl.uniformMatrix4fv(u.uMVP, false, mvp);
      gl.uniform4f(u.uFit, p.fa.zoom, p.fb.zoom, p.fa.depth, p.fb.depth);
      gl.uniform4f(u.uShift, p.fa.sx, p.fa.sy, p.fb.sx, p.fb.sy);
      gl.uniform1f(u.uDir, p.dir);
      gl.uniform2f(u.uSize, width, height);
      gl.uniform1i(u.uFrom, p.from);
      gl.uniform1f(u.uT, p.t);
      gl.uniform2f(u.uLocal, p.la, p.lb);
      gl.uniform3fv(u.uPointer, pointer);
      gl.uniform3f(u.uInk, theme.ink[0], theme.ink[1], theme.ink[2]);
      gl.uniform3f(u.uAccent, theme.accent[0], theme.accent[1], theme.accent[2]);
      gl.uniform1f(u.uDpr, dpr);
      gl.uniform4fv(u.uKeepA, p.fa.keep);
      gl.uniform4fv(u.uKeepB, p.fb.keep);
      gl.uniform1f(u.uFeather, 72);
      gl.uniform4fv(u.uFade, fade);
      gl.uniform1f(u.uAlpha, theme.light ? 0.95 : 0.9);
      gl.uniform1f(u.uPx, wide ? 1.15 : 1.0);
      gl.bindVertexArray(g.vao);
      gl.drawArrays(gl.POINTS, 0, cloud.count);
      gl.bindVertexArray(null);
    };

    // ---- 2D fallback: the nearest form, settled. ----
    let ctx2d: CanvasRenderingContext2D | null = null;
    const render2d = () => {
      if (!ctx2d || !cloud || !fits.length) return;
      const c = ctx2d;
      const k = Math.round(Math.min(FORMS - 1, Math.max(0, morph.get())));
      const ft = fits[k];
      setCamera(CAMERAS[k]);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const ink = `rgb(${theme.ink.map((v) => Math.round(v * 255)).join(" ")})`;
      const accent = `rgb(${theme.accent.map((v) => Math.round(v * 255)).join(" ")})`;
      const pos = cloud.pos[k];
      const keep = ft.keep;
      // The form as the reader sees it with the thrust on the reading line: detail receded, layers settled,
      // the site and its treatment in paint.
      const dim: Record<number, number> = { [ROLE.recede]: 0.4, [ROLE.sweep]: 0.8, [ROLE.settle]: 0.5 };
      for (let i = 0; i < cloud.count; i++) {
        const role = cloud.role[i * 4 + k];
        const z = role === ROLE.settle ? 0.012 : pos[i * 3 + 2];
        projectPoint(tmp, mvp, pos[i * 3], pos[i * 3 + 1], z);
        if (tmp[2] <= 0.05) continue;
        const x = ((tmp[0] / tmp[2]) * ft.zoom + ft.sx) * 0.5 * width + width / 2;
        const y = (0.5 - ((tmp[1] / tmp[2]) * ft.zoom + ft.sy) * 0.5) * height;
        if (x < keep[2] + 24 && x > keep[0] - 24) continue;
        const w = cloud.weight[i * 4 + k] * (dim[role] ?? 1);
        c.globalAlpha = Math.min(1, w) * 0.9;
        c.fillStyle = role === ROLE.key || role === ROLE.chosen || role === ROLE.treatment ? accent : ink;
        c.fillRect(x, y, 1.25, 1.25);
      }
      c.globalAlpha = 1;
    };

    // ---- Loop: frames only while something is changing. ----
    let raf = 0;
    let last = 0;
    let onScreen = false;

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(1 / 30, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      const r = canvas.getBoundingClientRect();
      const active = inside && !reduce.matches;
      presence += ((active ? 1 : 0) - presence) * (1 - Math.exp(-dt * 8));
      const tx = active ? clamp01((clientX - r.left) / r.width) * 2 - 1 : 0;
      const ty = active ? clamp01((clientY - r.top) / r.height) * 2 - 1 : 0;
      lookX += (tx - lookX) * (1 - Math.exp(-dt * 3));
      lookY += (ty - lookY) * (1 - Math.exp(-dt * 3));
      pointer[0] = clientX - r.left;
      pointer[1] = clientY - r.top;
      pointer[2] = presence;
      if (g) render();
      else render2d();
      const settled =
        Math.abs(presence - (active ? 1 : 0)) < 0.002 && Math.abs(tx - lookX) < 0.002 && Math.abs(ty - lookY) < 0.002;
      if (!settled) raf = requestAnimationFrame(frame);
      else last = 0;
    };

    const canDraw = () => onScreen && !document.hidden && width > 0 && !lost && (!!g || !!ctx2d);
    const kick = () => {
      if (canDraw() && !raf) raf = requestAnimationFrame(frame);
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
      // Draw now, not next frame, so a resize never shows a stretched or empty canvas.
      if (g) render();
      else render2d();
    };

    const setup = () => {
      cloud = buildForms(width < 640 ? 26000 : width < 1024 ? 40000 : 56000);
      const gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: false,
        premultipliedAlpha: true,
        depth: false,
        stencil: false,
        powerPreference: "high-performance",
      });
      if (gl) g = initGL(gl, cloud);
      if (!g && !gl) ctx2d = canvas.getContext("2d");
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
      kick();
    };

    const unsub = morph.on("change", kick);
    const ro = new ResizeObserver(resize);
    ro.observe(parent);
    if (root) ro.observe(root);
    const io = new IntersectionObserver(
      ([e]) => {
        onScreen = e.isIntersecting;
        kick();
      },
      { threshold: 0 },
    );
    io.observe(canvas);
    const mo = new MutationObserver(() => {
      readTheme();
      kick();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", kick);
    reduce.addEventListener("change", kick);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    resize();

    return () => {
      unsub();
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", kick);
      reduce.removeEventListener("change", kick);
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
  }, [morph]);

  return <canvas ref={ref} aria-hidden="true" className="absolute inset-0 block" />;
}
