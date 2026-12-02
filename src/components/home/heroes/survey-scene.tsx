"use client";

import { useEffect, useRef } from "react";

/*
 * The survey pass. Two grey images of the same generated photo: the photo itself (sky masked to black)
 * and its depth map, made with Depth Anything V2 and stored as nearness on a log scale:
 *   n = 0.06 + 0.94 * (1 - e),  e = ln(ft / DMIN) / ln(DMAX / DMIN),  sky n = 0.
 * The depth is 12-bit, packed into the red (high) and green (low) bytes of a lossless WebP, so the
 * contour lines run smooth instead of stepping. Feet come from fitting the model's relative disparity to the road surface, for a camera 10 ft up with a
 * 60 degree field of view. They are estimates for a generated image (the credits page says how it was made).
 */
const PHOTO = "/images/hero/survey-photo.webp";
const PHOTO_SM = "/images/hero/survey-photo-sm.webp";
const DEPTH = "/images/hero/survey-depth.webp";
const DEPTH_SM = "/images/hero/survey-depth-sm.webp";
const IMG_W = 1672;
const IMG_H = 941;
const DMIN = 40;
const DMAX = 3000;
/** Image row of the overpass deck on the left, the line we keep just under the words. */
const DECK_V = 0.42;
/** Image row of the top of the sign gantry. */
const GANTRY_V = 0.25;
const MAX_DPR = 2;
const MAX_RECTS = 16;
/** Iso-depth lines across the whole depth range. */
const LINES = 64;
/** Depth (e) behind the scan front over which its contour lines trail off. */
const BAND = 0.16;
/** Idle cycle, seconds: one pass near to far over the complete scene, then a rest. */
const SWEEP_S = 7.5;
const REST_S = 3.5;
const PERIOD = SWEEP_S + REST_S;
/** A click starts a quick pass from the clicked depth, out both ways. */
const PULSE_S = 1.8;
const LENS = 120; // CSS px radius of the halftone lens
const PARALLAX = 14; // CSS px of depth parallax at the pointer's furthest reach

/**
 * Survey marks: spots in the image (u, v from 0 to 1) whose distance is read from the depth map at run
 * time. Chosen on solid things (a guardrail post, a lane line, columns, the gantry post), so the readout
 * does not fall into the sky.
 */
const MARKS = [
  { u: 0.917, v: 0.77, side: -1 }, // guardrail post, foreground right
  { u: 0.317, v: 0.845, side: 1 }, // lane line dash
  { u: 0.457, v: 0.62, side: 1 }, // overpass column
  { u: 0.865, v: 0.47, side: -1 }, // sign gantry post
  { u: 0.642, v: 0.637, side: 1 }, // ramp column, far
] as const;

/* ------------------------------------------------------------------------------------------------ */
/* Shaders                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `#version 300 es
precision highp float;

uniform sampler2D uPhoto;
uniform highp sampler2D uDepth; // 12-bit nearness packed in R (high) and G (low), read without filtering
uniform vec2 uDepthSize;
uniform vec2 uRes;       // device px
uniform float uDpr;
uniform vec4 uMap;       // css -> uv: (ox, oy, 1/dw, 1/dh)
uniform float uTexel;    // image px per css px
uniform vec2 uPar;       // depth parallax, css px
uniform vec4 uSweep;     // scan front (e), band width (e), front line strength, unused
uniform vec4 uPulse;     // click pass: origin (e), radius (e), strength, unused
uniform vec4 uFinal;     // contours everywhere, line alpha, line half width (css px), unused
uniform vec4 uFade;      // halftone fades from x to nothing at y; lines from z to nothing at w (css y)
uniform vec2 uClear;     // clearing around the words (inner, outer), css px
uniform vec4 uRects[${MAX_RECTS}];
uniform int uRectCount;
uniform vec3 uPointer;   // css x, css y, presence
uniform float uCell;     // halftone cell, css px
uniform vec3 uTone;      // lo, hi, gamma
uniform vec3 uInk;
uniform vec3 uBg;
uniform vec3 uAccent;

out vec4 outColor;

const mat2 ROT = mat2(0.70710678, 0.70710678, -0.70710678, 0.70710678);

float decode(vec4 c) { return dot(c.rg, vec2(255.0 * 256.0, 255.0)) / 65535.0; }

// Bilinear by hand: filtering the packed bytes would mix high and low halves.
float nearness(vec2 uv) {
  vec2 p = uv * uDepthSize - 0.5;
  ivec2 i = ivec2(floor(p));
  vec2 f = p - floor(p);
  ivec2 hi = ivec2(uDepthSize) - 1;
  float a = decode(texelFetch(uDepth, clamp(i, ivec2(0), hi), 0));
  float b = decode(texelFetch(uDepth, clamp(i + ivec2(1, 0), ivec2(0), hi), 0));
  float c = decode(texelFetch(uDepth, clamp(i + ivec2(0, 1), ivec2(0), hi), 0));
  float d = decode(texelFetch(uDepth, clamp(i + ivec2(1, 1), ivec2(0), hi), 0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float tone(vec2 uv, float cellCss) {
  float lod = log2(max(1.0, cellCss * uTexel * 0.7));
  float l = textureLod(uPhoto, uv, lod).r;
  float t = clamp((l - uTone.x) / (uTone.y - uTone.x), 0.0, 1.0);
  return pow(t, uTone.z);
}

// A 45 degree dot screen: coverage of this pixel by the dot of its cell, dot area following the tone.
float dots(vec2 css, vec2 uv, float cell, float k) {
  vec2 q = ROT * css / cell;
  float d = length(fract(q) - 0.5);
  float r = sqrt(tone(uv, cell) * k) * 0.56;
  float aa = 0.75 / (cell * uDpr);
  return 1.0 - smoothstep(r - aa, r + aa, d);
}

void main() {
  vec2 dev = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 css = dev / uDpr;

  // Masks: nothing within reach of the words, and the scene dissolves into the page at the bottom,
  // halftone first, the lines last.
  float dist = 1e5;
  for (int i = 0; i < ${MAX_RECTS}; i++) {
    if (i >= uRectCount) break;
    vec4 r = uRects[i];
    vec2 q = max(max(r.xy - css, css - r.zw), 0.0);
    dist = min(dist, length(q));
  }
  float clear = smoothstep(uClear.x, uClear.y, dist);
  float lnMask = clear * (1.0 - smoothstep(uFade.z, uFade.w, css.y));
  float htMask = clear * (1.0 - smoothstep(uFade.x, uFade.y, css.y));
  if (lnMask <= 0.0) { outColor = vec4(uBg, 1.0); return; }

  // Depth, with a little parallax: near things shift with the pointer, far ones barely.
  vec2 uv0 = (css - uMap.xy) * uMap.zw;
  float n0 = nearness(uv0);
  vec2 uv = uv0 + uPar * (n0 - 0.35) * uMap.zw;
  float n = nearness(uv);
  float scene = smoothstep(0.02, 0.05, n);
  float e = clamp(1.0 - (n - 0.06) / 0.94, 0.0, 1.0);
  float ew = max(fwidth(e), 1e-6);

  // Iso-depth lines, a constant width in px however steep the depth; they fade where depth jumps
  // (an edge) or bunches too tightly to draw.
  float f = e * ${LINES.toFixed(1)};
  float fw = max(fwidth(f), 1e-6);
  float lineD = abs(fract(f + 0.5) - 0.5) / fw;
  float hw = uFinal.z * uDpr;
  float line = (1.0 - smoothstep(hw - 0.5, hw + 0.6, lineD)) * (1.0 - smoothstep(0.22, 0.42, fw)) * scene;

  // The scan passes over the complete scene: the band right behind its front draws contour lines.
  float behind = uSweep.x - e;
  float t = clamp(behind / uSweep.y, 0.0, 1.0);
  float band = step(0.0, behind) * pow(1.0 - t, 1.4);
  float edgeOk = (1.0 - smoothstep(0.004, 0.012, ew * uDpr)) * scene;
  float front = (1.0 - smoothstep(0.6 * uDpr, 1.6 * uDpr, abs(behind) / ew)) * edgeOk * step(uSweep.x, 1.02);

  // The click pass, out from its depth both ways.
  float pd = abs(e - uPulse.x) - uPulse.y;
  float pBand = uPulse.z * step(pd, 0.0) * pow(1.0 - clamp(-pd / 0.08, 0.0, 1.0), 1.5);
  float pFront = uPulse.z * (1.0 - smoothstep(0.6 * uDpr, 1.6 * uDpr, abs(pd) / ew)) * edgeOk;

  // Lens: a finer, full screen of dots around the pointer, whatever the scan has reached.
  float lens = uPointer.z * (1.0 - smoothstep(${(LENS * 0.55).toFixed(1)}, ${LENS.toFixed(1)}, length(css - uPointer.xy)));

  // The halftone is always there; only the hero's last scroll drops it, leaving the lines.
  float ht = htMask * (1.0 - uFinal.x);
  float v = 0.0;
  if (ht > 0.002) v = dots(css, uv, uCell, ht) * 0.72 * scene;
  if (lens > 0.002) v = mix(v, dots(css, uv, uCell * 0.55, 1.0) * scene * htMask * (1.0 - uFinal.x), lens);
  // The scan band thins the dots under its lines, the click pass more, so the lines read.
  v *= (1.0 - band * 0.55) * (1.0 - pBand * 0.85);
  float lineOn = max(max(band, pBand), uFinal.x);
  v = max(v, line * lineOn * uFinal.y * lnMask);

  vec3 col = mix(uBg, uInk, v);
  float acc = max(front * uSweep.z, pFront) * lnMask * (1.0 - uFinal.x);
  col = mix(col, uAccent, clamp(acc, 0.0, 1.0));
  outColor = vec4(col, 1.0);
}
`;

/* ------------------------------------------------------------------------------------------------ */
/* Theme                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

type Rgb = [number, number, number];
type Colors = { dark: boolean; bg: Rgb; ink: Rgb; accent: Rgb };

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
  probe.fillStyle = "#000";
  probe.fillStyle = value;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}

function readColors(): Colors {
  const root = document.documentElement;
  const cs = getComputedStyle(root);
  const dark = root.classList.contains("dark");
  const v = (n: string) => cs.getPropertyValue(n).trim();
  return {
    dark,
    bg: toRgb(v("--bg"), dark ? [0.05, 0.05, 0.06] : [0.94, 0.93, 0.92]),
    ink: toRgb(v("--ink"), dark ? [0.95, 0.95, 0.93] : [0.06, 0.07, 0.07]),
    // Yellow at night; the darker accent ink by day, where yellow lines would vanish on the pale page.
    accent: toRgb(v(dark ? "--paint" : "--paint-ink"), [1, 0.78, 0.17]),
  };
}

/**
 * Photo brightness to dot size. Bright things (columns, the deck, the guardrail, lane paint) take ink in
 * both themes, so the scene reads as a print of its lit surfaces; the dark asphalt stays a sparse screen.
 */
const TONE = { dark: [0.2, 0.9, 1.7], light: [0.22, 0.95, 1.9] } as const;

/* ------------------------------------------------------------------------------------------------ */
/* Layout                                                                                           */
/* ------------------------------------------------------------------------------------------------ */

type Layout = {
  width: number;
  height: number;
  /** One screen: the hero's first viewport, CSS px. */
  vh: number;
  wide: boolean;
  dw: number;
  dh: number;
  ox: number;
  oy: number;
  cell: number;
  /** Halftone fades from `htA` to nothing at `htB`; lines from `lnA` to nothing at `lnB` (CSS y). */
  htA: number;
  htB: number;
  lnA: number;
  lnB: number;
  clearIn: number;
  clearOut: number;
  rects: Float32Array;
  count: number;
  copyBottom: number;
};

/** One box per line of text and per button in `els`, relative to `origin`. */
function textBoxes(els: Element[], origin: DOMRect, out: Float32Array) {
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
  for (const el of els) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      if (!t.textContent?.trim() || t.parentElement?.closest("style, a, button")) continue;
      range.selectNodeContents(t);
      for (const r of range.getClientRects()) add(r);
    }
    for (const a of el.querySelectorAll("a, button")) add(a.getBoundingClientRect());
  }
  return n;
}

function computeLayout(canvas: HTMLElement, els: Element[], rects: Float32Array, copyEl: Element | null): Layout {
  const r = canvas.getBoundingClientRect();
  const width = Math.max(1, Math.round(r.width));
  const height = Math.max(1, Math.round(r.height));
  const wide = window.matchMedia("(min-width: 1024px)").matches;
  const count = textBoxes(els, r, rects);
  const cb = copyEl?.getBoundingClientRect();
  const copyBottom = cb ? cb.bottom - r.top : height * 0.45;
  // The hero is taller than the screen by a fixed margin (9rem, 11rem from lg); that margin is where
  // the scene dissolves into the page.
  const tail = wide ? 176 : 144;
  const vh = height - tail;

  // The overpass deck sits just under the words; the photo runs down past the hero's bottom edge.
  const bleed = 24;
  const deckY = copyBottom + (wide ? 36 : 28);
  // On narrow screens that would crop to a sliver of the photo; cap the zoom (the deck then sits lower,
  // with more empty sky under the words).
  const cap = ((width * 3) / IMG_W) * IMG_H;
  const capped = (height + bleed - deckY) / (1 - DECK_V) > cap;
  let dh = capped ? cap : (height + bleed - deckY) / (1 - DECK_V);
  let s = dh / IMG_H;
  s = Math.max(s, (width + bleed * 2) / IMG_W);
  const dw = IMG_W * s;
  dh = IMG_H * s;
  // Keep the interchange in view: on narrow screens centre between the columns and the gantry post.
  const focusU = wide ? 0.56 : 0.63;
  const ox = Math.min(-bleed, Math.max(width + bleed - dw, width * 0.5 - focusU * dw));
  // The deck sits under the words. Where the zoom is capped, the top of the gantry sits just under the
  // words instead; the photo then ends above the hero's bottom edge, and the scene dissolves before its
  // last row.
  const oy = capped ? copyBottom + 16 - GANTRY_V * dh : height + bleed - dh;
  const end = Math.min(height - 4, oy + dh - 8);
  const zone = wide ? 250 : 190;

  return {
    width,
    height,
    vh,
    wide,
    dw,
    dh,
    ox,
    oy,
    cell: wide ? 6 : 5,
    htA: end - zone * 1.1,
    htB: end - zone * 0.3,
    lnA: end - zone * 0.8,
    lnB: end,
    clearIn: wide ? 14 : 10,
    clearOut: wide ? 72 : 48,
    rects,
    count,
    copyBottom,
  };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / Math.max(1e-3, b - a)));
  return t * t * (3 - 2 * t);
};

/** Feet from the encoded log depth e (0 near, 1 far). */
const feet = (e: number) => DMIN * Math.exp(e * Math.log(DMAX / DMIN));
const roundFeet = (ft: number) => (ft < 100 ? Math.round(ft / 5) * 5 : ft < 1000 ? Math.round(ft / 10) * 10 : Math.round(ft / 50) * 50);

/* ------------------------------------------------------------------------------------------------ */
/* WebGL2                                                                                           */
/* ------------------------------------------------------------------------------------------------ */

const UNIFORMS = [
  "uPhoto", "uDepth", "uDepthSize", "uRes", "uDpr", "uMap", "uTexel", "uPar", "uSweep", "uPulse", "uFinal", "uFade",
  "uClear", "uRects", "uRectCount", "uPointer", "uCell", "uTone", "uInk", "uBg", "uAccent",
] as const;

type Gl = {
  gl: WebGL2RenderingContext;
  program: WebGLProgram;
  textures: WebGLTexture[];
  vao: WebGLVertexArrayObject | null;
  buf: WebGLBuffer | null;
  u: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
};

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    if (process.env.NODE_ENV !== "production") console.warn("survey shader:", gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function texture(gl: WebGL2RenderingContext, unit: number, img: HTMLImageElement, mips: boolean, packed = false) {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  // The packed depth must arrive byte for byte.
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  if (packed) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  const filter = packed ? gl.NEAREST : gl.LINEAR;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

function setupGl(gl: WebGL2RenderingContext, photo: HTMLImageElement, depth: HTMLImageElement): Gl | null {
  const vs = compile(gl, gl.VERTEX_SHADER, VERT);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.bindAttribLocation(program, 0, "aPos");
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const tp = texture(gl, 0, photo, true);
  const td = texture(gl, 1, depth, false, true);
  if (!tp || !td) return null;

  const u = {} as Gl["u"];
  for (const n of UNIFORMS) u[n] = gl.getUniformLocation(program, n);
  gl.uniform1i(u.uPhoto, 0);
  gl.uniform1i(u.uDepth, 1);
  gl.uniform2f(u.uDepthSize, depth.naturalWidth, depth.naturalHeight);
  return { gl, program, textures: [tp, td], vao, buf, u };
}

/* ------------------------------------------------------------------------------------------------ */
/* 2D fallback: a still halftone of the whole scene, drawn once                                     */
/* ------------------------------------------------------------------------------------------------ */

function drawFallback(ctx: CanvasRenderingContext2D, photo: HTMLImageElement, l: Layout, c: Colors) {
  const dpr = ctx.canvas.width / l.width;
  // A 45 degree screen, as in the shader: every other point of a square lattice of cell / sqrt 2.
  const cell = l.cell / Math.SQRT2;
  const w = Math.ceil(l.width / cell) + 2;
  const h = Math.ceil(l.height / cell) + 2;
  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const o = off.getContext("2d", { willReadFrequently: true });
  if (!o) return;
  o.drawImage(photo, l.ox / cell, l.oy / cell, l.dw / cell, l.dh / cell);
  const px = o.getImageData(0, 0, w, h).data;
  const css = (rgb: Rgb) => `rgb(${rgb.map((n) => Math.round(n * 255)).join(",")})`;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = css(c.bg);
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = css(c.ink);
  ctx.globalAlpha = 0.72;
  const [lo, hi, gamma] = c.dark ? TONE.dark : TONE.light;
  ctx.beginPath();
  for (let y = 0; y < h; y++) {
    for (let x = (y & 1); x < w; x += 2) {
      const cx = (x + 0.5) * cell;
      const cy = (y + 0.5) * cell;
      let m = 1 - smooth(l.htA, l.htB, cy);
      if (m <= 0) continue;
      let dist = 1e5;
      for (let i = 0; i < l.count; i++) {
        const qx = Math.max(l.rects[i * 4] - cx, cx - l.rects[i * 4 + 2], 0);
        const qy = Math.max(l.rects[i * 4 + 1] - cy, cy - l.rects[i * 4 + 3], 0);
        dist = Math.min(dist, Math.hypot(qx, qy));
      }
      m *= smooth(l.clearIn, l.clearOut, dist);
      const lum = px[(y * w + x) * 4] / 255;
      const t = Math.pow(Math.min(1, Math.max(0, (lum - lo) / (hi - lo))), gamma) * m;
      const r = Math.sqrt(t) * 0.56 * l.cell;
      if (r < 0.25) continue;
      ctx.moveTo(cx + r, cy);
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    }
  }
  ctx.fill();
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------------------------------------------ */
/* Component                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

/**
 * The scan. The canvas sits behind the words (pointer-events none, aria-hidden); the survey marks and the
 * pointer's depth probe are drawn in a layer above it, also inert. Runs only while on screen and the tab
 * is visible, follows the theme, tracks the pointer on the window, reads the hero's scroll position each
 * frame (no scroll listener), paints one still frame under reduced motion, and falls back to a still 2D
 * halftone without WebGL2.
 */
export default function SurveyScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const flatRef = useRef<HTMLCanvasElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const flat = flatRef.current;
    const layer = layerRef.current;
    const probeEl = probeRef.current;
    const section = canvas?.closest("section");
    if (!canvas || !flat || !layer || !probeEl || !section) return;
    const copyEl = section.querySelector("[data-survey-copy]");
    // The words the scene clears around. (The note at the foot of the screen sits on its own chip.)
    const measured = copyEl ? [copyEl] : [];
    const marks = Array.from(layer.querySelectorAll<HTMLElement>("[data-mark]"));
    const markText = marks.map((m) => m.querySelector<HTMLElement>("[data-ft]"));
    const probeText = probeEl.querySelector<HTMLElement>("[data-ft]");

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let colors = readColors();
    const rects = new Float32Array(MAX_RECTS * 4);
    let layout = computeLayout(canvas, measured, rects, copyEl);
    let dpr = 1;
    let raf = 0;
    let last = 0;
    let time = 0;
    let onScreen = false;
    let disposed = false;
    let photo: HTMLImageElement | null = null;
    let depthImg: HTMLImageElement | null = null;
    let g: Gl | null = null;
    let ctx2d: CanvasRenderingContext2D | null = null;
    // Depth on the CPU, for the readouts.
    let depthPx: Uint8ClampedArray | null = null;
    let depthW = 0;
    let depthH = 0;

    const pointer = { x: -1e4, y: -1e4, cx: -1e4, cy: -1e4, active: false, mouse: false, presence: 0, tapUntil: 0 };
    let parX = 0;
    let parY = 0;
    // The click pass: origin depth, start time (or -1).
    let pulseE = 0;
    let pulseT = -1;
    // Per-frame scan state, kept for the marks.
    let sweep = -0.1;
    let frontOn = 1;
    let finalAmt = 0;
    let fadeOut = 0;
    const markE = new Float32Array(MARKS.length);
    const markN = new Float32Array(MARKS.length);
    const markX = new Float32Array(MARKS.length);
    const markY = new Float32Array(MARKS.length);
    const markFits = new Uint8Array(MARKS.length);
    const markOn = new Uint8Array(MARKS.length);
    let probeFt = -1;
    /** Where the idle sweep starts: just nearer than the nearest depth on the first screen. */
    let eStart = -0.02;
    let probeOn = false;

    /** Nearness (0..1) at an image point, the largest within a couple of px, so thin posts still read. */
    const nearAt = (u: number, v: number, reach = 2) => {
      if (!depthPx) return 0;
      const x0 = Math.round(u * (depthW - 1));
      const y0 = Math.round(v * (depthH - 1));
      let best = 0;
      for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
          const x = Math.min(depthW - 1, Math.max(0, x0 + dx));
          const y = Math.min(depthH - 1, Math.max(0, y0 + dy));
          const k = (y * depthW + x) * 4;
          best = Math.max(best, (depthPx[k] * 256 + depthPx[k + 1]) / 65535);
        }
      }
      return best;
    };
    const eOf = (n: number) => Math.min(1, Math.max(0, 1 - (n - 0.06) / 0.94));
    /** Encoded depth under a CSS point, or -1 over the sky. */
    const eAtCss = (x: number, y: number) => {
      const u = (x - layout.ox - parX * 0.3) / layout.dw;
      const v = (y - layout.oy - parY * 0.3) / layout.dh;
      if (u < 0 || u > 1 || v < 0 || v > 1) return -1;
      const n = nearAt(u, v, 0);
      return n < 0.04 ? -1 : eOf(n);
    };

    /* Marks: read each one's depth and keep the ones that are in view and clear of the words. */
    const placeMarks = () => {
      const l = layout;
      let shown = 0;
      // The nearest depth on the first screen: the road along the fold.
      const fold = Math.min(l.vh, window.innerHeight) - 8;
      let nearest = 0;
      for (let x = 0.1; x < 0.95; x += 0.1) {
        nearest = Math.max(nearest, nearAt((l.width * x - l.ox) / l.dw, Math.min(1, (fold - l.oy) / l.dh), 0));
      }
      eStart = nearest > 0.04 ? Math.max(-0.02, eOf(nearest) - 0.05) : -0.02;
      for (let i = 0; i < MARKS.length; i++) {
        const m = MARKS[i];
        const n = nearAt(m.u, m.v);
        const e = eOf(n);
        markE[i] = n < 0.04 ? 2 : e;
        markN[i] = n;
        const sx = l.ox + m.u * l.dw;
        const sy = l.oy + m.v * l.dh;
        markX[i] = sx;
        markY[i] = sy;
        const el = marks[i];
        const t = markText[i];
        if (t) t.textContent = `${roundFeet(feet(e))} ft`;
        const tw = (t?.offsetWidth ?? 48) + 9;
        const x0 = m.side > 0 ? sx : sx - tw;
        const box = { x0: x0 - 8, y0: sy - 24, x1: x0 + tw + 8, y1: sy + 10 };
        let fits = n >= 0.04 && sx > 16 && sx < l.width - 16 && box.x0 > 8 && box.x1 < l.width - 8 && sy < l.vh - 40 && box.y0 > 65;
        for (let r = 0; r < l.count && fits; r++) {
          const [rx0, ry0, rx1, ry1] = l.rects.subarray(r * 4, r * 4 + 4);
          const mg = 20;
          fits = box.x0 > rx1 + mg || box.y0 > ry1 + mg || box.x1 < rx0 - mg || box.y1 < ry0 - mg;
        }
        // Phones get three marks at most, so the small picture stays a picture.
        if (fits && !l.wide && shown >= 3) fits = false;
        if (fits) shown++;
        markFits[i] = fits ? 1 : 0;
        el.dataset.side = m.side > 0 ? "r" : "l";
      }
    };

    const showMarks = () => {
      for (let i = 0; i < MARKS.length; i++) {
        const on = markFits[i] === 1 && finalAmt < 0.25;
        if ((markOn[i] === 1) !== on) {
          markOn[i] = on ? 1 : 0;
          marks[i].dataset.on = on ? "true" : "false";
        }
        // The same shift the shader gives the photo at this depth.
        const k = markN[i] - 0.35;
        const x = markX[i] - parX * k;
        const y = markY[i] - parY * k;
        marks[i].style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      }
    };

    /* Rendering */
    const uploadStatic = () => {
      if (!g) return;
      const { gl, u } = g;
      const l = layout;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.uRes, canvas.width, canvas.height);
      gl.uniform1f(u.uDpr, dpr);
      gl.uniform4f(u.uMap, l.ox, l.oy, 1 / l.dw, 1 / l.dh);
      gl.uniform1f(u.uTexel, (photo?.naturalWidth ?? IMG_W) / l.dw);
      gl.uniform4f(u.uFade, l.htA, l.htB, l.lnA, l.lnB);
      gl.uniform2f(u.uClear, l.clearIn, l.clearOut);
      gl.uniform4fv(u.uRects, l.rects);
      gl.uniform1i(u.uRectCount, l.count);
      gl.uniform1f(u.uCell, l.cell);
      const tone = colors.dark ? TONE.dark : TONE.light;
      gl.uniform3f(u.uTone, tone[0], tone[1], tone[2]);
      gl.uniform3f(u.uInk, colors.ink[0], colors.ink[1], colors.ink[2]);
      gl.uniform3f(u.uBg, colors.bg[0], colors.bg[1], colors.bg[2]);
      gl.uniform3f(u.uAccent, colors.accent[0], colors.accent[1], colors.accent[2]);
    };

    const render = () => {
      if (g) {
        const { gl, u } = g;
        const pulseAge = pulseT < 0 ? 1 : (time - pulseT) / PULSE_S;
        const pulseOn = pulseT < 0 ? 0 : Math.max(0, 1 - pulseAge) ** 0.7;
        // Line width: 1.2 CSS px, thinning to a hairline as the hero leaves.
        const hw = 0.62 - 0.38 * fadeOut;
        const alpha = (finalAmt > 0 ? 0.85 - 0.25 * finalAmt : 0.85) * (1 - fadeOut);
        gl.uniform2f(u.uPar, parX, parY);
        gl.uniform4f(u.uSweep, sweep, BAND, frontOn, 0);
        gl.uniform4f(u.uPulse, pulseE, 0.05 + 0.4 * (1 - (1 - Math.min(1, pulseAge)) ** 2), pulseOn, 0);
        gl.uniform4f(u.uFinal, finalAmt, alpha, hw, 0);
        gl.uniform3f(u.uPointer, pointer.x, pointer.y, pointer.presence);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (canvas.dataset.on !== "1") canvas.dataset.on = "1";
      } else if (ctx2d && photo) {
        drawFallback(ctx2d, photo, layout, colors);
        flat.dataset.on = "1";
      }
      showMarks();
      if (layer.dataset.on !== "1") layer.dataset.on = "1";
    };

    /** Where the idle scan front is at a time: one pass, then a rest with no band. */
    const idle = (t: number) => {
      const p = t % PERIOD;
      if (p >= SWEEP_S) return 1.4;
      const k = p / SWEEP_S;
      // From the nearest depth in view (the nearest road is below the fold), easing out toward the far
      // end where the depths bunch up.
      return eStart + (1.3 - eStart) * (0.3 * k + 0.7 * k * k * (3 - 2 * k));
    };

    const scroll = () => {
      // How far the hero has scrolled away, in screens.
      const r = section.getBoundingClientRect();
      return Math.min(1.3, Math.max(0, -r.top / Math.max(1, window.innerHeight)));
    };

    const step = (dt: number) => {
      time += dt;
      const now = performance.now();
      if (pointer.tapUntil && now > pointer.tapUntil) {
        pointer.active = false;
        pointer.tapUntil = 0;
      }
      pointer.presence += ((pointer.active ? 1 : 0) - pointer.presence) * (1 - Math.exp(-dt * 6));
      const r = canvas.getBoundingClientRect();
      pointer.x = pointer.cx - r.left;
      pointer.y = pointer.cy - r.top;

      // Parallax: toward the pointer, eased.
      const nx = Math.max(-1, Math.min(1, (pointer.x - layout.width / 2) / (layout.width / 2)));
      const ny = Math.max(-1, Math.min(1, (pointer.y - layout.vh / 2) / (layout.vh / 2)));
      const ease = 1 - Math.exp(-dt * 3);
      parX += (nx * PARALLAX * pointer.presence - parX) * ease;
      parY += (ny * PARALLAX * 0.6 * pointer.presence - parY) * ease;

      // Idle sweep, then scroll takes over: the last pass runs out to the far depths, the halftone drops
      // out, the lines thin into the page.
      const travel = scroll();
      const iS = idle(time);
      const drive = smooth(0.0, 0.22, travel);
      const sS = -0.06 + 1.16 * smooth(0.0, 0.5, travel);
      sweep = iS + (Math.max(iS * (1 - drive), sS) - iS) * drive;
      finalAmt = smooth(0.38, 0.72, travel);
      fadeOut = smooth(0.7, 1.05, travel);
      frontOn = 1;
      if (pulseT >= 0 && time - pulseT > PULSE_S) pulseT = -1;

      // Depth probe at the pointer (mouse only), in feet from the depth map.
      let ft = -1;
      if (pointer.mouse && pointer.presence > 0.5 && finalAmt < 0.3) {
        const e = eAtCss(pointer.x, pointer.y);
        let inCopy = false;
        for (let i = 0; i < layout.count && !inCopy; i++) {
          const b = layout.rects;
          const k = i * 4;
          inCopy = pointer.x > b[k] - 24 && pointer.x < b[k + 2] + 24 && pointer.y > b[k + 1] - 24 && pointer.y < b[k + 3] + 24;
        }
        if (e >= 0 && !inCopy && pointer.y < layout.vh) ft = roundFeet(feet(e));
      }
      const on = ft > 0;
      if (on !== probeOn) {
        probeOn = on;
        probeEl.dataset.on = on ? "true" : "false";
      }
      if (on) {
        if (ft !== probeFt && probeText) {
          probeFt = ft;
          probeText.textContent = `${ft} ft`;
        }
        probeEl.style.transform = `translate3d(${(pointer.x + 18).toFixed(1)}px, ${(pointer.y + 18).toFixed(1)}px, 0)`;
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      step(dt);
      render();
    };

    const still = () => {
      // Reduced motion or the fallback: the scene halftoned with one band of contours mid-depth.
      parX = parY = 0;
      sweep = 0.5;
      frontOn = 0;
      finalAmt = 0;
      fadeOut = 0;
      pulseT = -1;
      pointer.presence = 0;
      probeEl.dataset.on = "false";
      render();
    };

    const ready = () => !!photo && !!depthImg && (!!g || !!ctx2d);

    const sync = () => {
      const run = ready() && !!g && onScreen && !document.hidden && !reduce.matches && layout.width > 0;
      if (run && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      } else if (!run && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (!run && ready()) still();
    };

    const measure = () => {
      if (disposed) return;
      layout = computeLayout(canvas, measured, rects, copyEl);
      placeMarks();
      uploadStatic();
      if (!raf && ready()) still();
    };

    const resize = () => {
      layout = computeLayout(canvas, measured, rects, copyEl);
      dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      canvas.width = flat.width = Math.max(1, Math.round(layout.width * dpr));
      canvas.height = flat.height = Math.max(1, Math.round(layout.height * dpr));
      placeMarks();
      uploadStatic();
      if (!raf && ready()) still();
    };

    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const inside = x >= 0 && y >= 0 && x <= r.width && y <= r.height;
      if (e.pointerType === "mouse") {
        pointer.cx = e.clientX;
        pointer.cy = e.clientY;
        pointer.active = inside;
        pointer.mouse = true;
        pointer.tapUntil = 0;
      } else if (e.type === "pointerdown" && inside) {
        // Touch and pen: a tap opens the lens there for a moment.
        pointer.cx = e.clientX;
        pointer.cy = e.clientY;
        pointer.active = true;
        pointer.mouse = false;
        pointer.tapUntil = performance.now() + 1400;
      }
      // A press on the scene (not on a link or button) starts a quick pass from the depth under it.
      if (e.type === "pointerdown" && inside && g && !reduce.matches) {
        const target = e.target as Element | null;
        if (target?.closest("a, button, input, select, textarea")) return;
        const d = eAtCss(x, y);
        if (d >= 0) {
          pulseE = d;
          pulseT = time;
        }
      }
    };
    const leave = (e: PointerEvent) => {
      // A lifted finger also "leaves" the page; a tap keeps its lens until its timer runs out.
      if (e.pointerType === "mouse") pointer.active = false;
    };

    const start = () => {
      if (disposed || !photo || !depthImg) return;
      // Depth on the CPU for the readouts.
      const c = document.createElement("canvas");
      c.width = depthW = depthImg.naturalWidth;
      c.height = depthH = depthImg.naturalHeight;
      const cx = c.getContext("2d", { willReadFrequently: true });
      if (cx) {
        cx.drawImage(depthImg, 0, 0);
        depthPx = cx.getImageData(0, 0, depthW, depthH).data;
      }
      const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: "low-power" });
      g = gl ? setupGl(gl, photo, depthImg) : null;
      // No WebGL2 (or the shader failed): a still 2D halftone on its own canvas.
      if (!g) ctx2d = flat.getContext("2d");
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
      sync();
    };
    const onRestored = () => {
      const gl = canvas.getContext("webgl2");
      if (gl && photo && depthImg) g = setupGl(gl, photo, depthImg);
      if (g) {
        ctx2d = null;
        flat.dataset.on = "0";
      }
      uploadStatic();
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
      uploadStatic();
      if (!raf && ready()) still();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", sync);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    void document.fonts?.ready.then(measure);
    section.addEventListener("animationend", measure);

    const small = !window.matchMedia("(min-width: 768px)").matches;
    const load = (src: string) => {
      const im = new Image();
      im.decoding = "async";
      im.src = src;
      return im.decode().then(() => im);
    };
    Promise.all([load(small ? PHOTO_SM : PHOTO), load(small ? DEPTH_SM : DEPTH)])
      .then(([p, d]) => {
        photo = p;
        depthImg = d;
        start();
      })
      .catch(() => {
        /* No images: the hero stays plain, the words are unaffected. */
      });

    return () => {
      disposed = true;
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", sync);
      section.removeEventListener("animationend", measure);
      reduce.removeEventListener("change", sync);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (g) {
        const { gl } = g;
        for (const t of g.textures) gl.deleteTexture(t);
        gl.deleteBuffer(g.buf);
        gl.deleteVertexArray(g.vao);
        gl.deleteProgram(g.program);
        g = null;
      }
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
      <div
        ref={layerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden opacity-0 transition-opacity duration-700 ease-road data-[on='1']:opacity-100"
      >
        {MARKS.map((m, i) => (
          // A survey mark: a short paint tick on the spot, a leader, and the distance.
          <div
            key={i}
            data-mark=""
            data-on="false"
            className="group/mark absolute top-0 left-0 opacity-0 transition-opacity duration-500 ease-road data-[on=true]:opacity-100"
          >
            <svg
              width="10"
              height="10"
              viewBox="0 0 10 10"
              className="absolute -top-[5px] -left-[5px] overflow-visible stroke-paint-ink"
              strokeWidth={1.5}
            >
              <path d="M0 5H10M5 0V10" />
            </svg>
            <span
              data-ft=""
              className={
                "absolute -top-[26px] rounded-[2px] bg-bg px-1 py-px font-mono text-meta whitespace-nowrap tabular text-ink " +
                (m.side > 0 ? "left-[6px]" : "right-[6px]")
              }
            />
          </div>
        ))}
        <div
          ref={probeRef}
          data-on="false"
          className="absolute top-0 left-0 opacity-0 transition-opacity duration-150 ease-road data-[on=true]:opacity-100"
        >
          <span data-ft="" className="rounded-[2px] bg-bg px-1 py-px font-mono text-meta whitespace-nowrap tabular text-paint-ink" />
        </div>
      </div>
    </>
  );
}
