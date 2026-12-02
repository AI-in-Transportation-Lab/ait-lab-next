"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";

/** A specimen label: a spot in the image (u, v from 0 to 1), its name, and the research area it links to. */
export type DitherPin = {
  spot: string;
  slug: string;
  area: string;
  u: number;
  v: number;
  /** Where the tag sits relative to the spot, in CSS px (the leader line runs between). */
  dx: number;
  dy: number;
};

const SRC = "/images/hero/dither-intersection.webp";
const SRC_SM = "/images/hero/dither-intersection-sm.webp";
/** The photo's focus in image coordinates: the middle of the intersection. Cover crops keep it in view. */
const FOCUS_U = 0.74;
const FOCUS_V = 0.5;
const MAX_DPR = 2;
/** Pointer samples kept for the wake. Must match TRAIL in the shader. */
const TRAIL = 32;
const LENS = 150; // CSS px radius of the resolving lens
const BAND_PERIOD = 13; // seconds per idle sweep, pause included
const BAND_TRAVEL = 0.72; // share of the period the band is moving
/** Text boxes the grain clears around (lines of the title and lead, the buttons). Must match the shader. */
const MAX_RECTS = 16;
/** How far (CSS px) the ragged edges of the fades reach, per grain. */
const FRAY = 90;
/**
 * The south approach, in image coordinates: its sidewalks, curbs and lane lines run off the bottom of the
 * photo. Below the photo the scene repeats the last rows of that strip (no cars in them), so the road keeps
 * going down past the words and dissolves into the next section, its lane lines leading the eye down.
 */
const ROAD_U0 = 0.625;
const ROAD_U1 = 0.841;
const STRIP_V0 = 0.94;
/**
 * Tone curve (lo, hi, gamma) from photo brightness to ink density. Bright things take ink in both themes,
 * so lane paint, crosswalks, kerbs and roofs read as the lines of a plan drawing (light on night, dark on
 * day), and the mid-grey asphalt and grass that fill most of the photo stay a sparse hatch.
 */
const TONE = { dark: [0.3, 0.95, 1.6], light: [0.3, 0.95, 1.5] } as const;

/* ------------------------------------------------------------------------------------------------ */
/* Shaders                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `#version 300 es
precision highp float;
precision highp int;

uniform sampler2D uTex;
uniform vec2 uRes;        // canvas size, device px
uniform float uDpr;
uniform vec4 uMap;        // css px -> uv: (ox, oy, 1/drawnW, 1/drawnH)
uniform vec4 uFade;       // top fade (from, to) and bottom dissolve (from, to), css y
uniform vec2 uRoad;       // the road's own dissolve (from, to), css y; it reaches nothing at the hero's bottom edge
uniform vec2 uClear;      // clearing around the words: (inner, outer) css px from a text box
uniform vec4 uRects[${MAX_RECTS}]; // text boxes, css px (x0, y0, x1, y1)
uniform int uRectCount;
uniform vec3 uInk;
uniform vec3 uBg;
uniform vec3 uAccent;
uniform vec3 uPointer;    // css x, css y, presence
uniform vec2 uBand;       // css x of the sweep, strength
uniform vec4 uTrail[${TRAIL}]; // css x, css y, life 0..1, unused
uniform vec4 uTrailBox;   // bounds of the live wake, padded; pixels outside skip the loop
uniform float uTime;
uniform float uTexel;     // image px per css px at the current crop
uniform vec3 uTone;       // lo, hi, gamma

out vec4 outColor;

int bayer8(ivec2 p) {
  int x = p.x & 7;
  int y = p.y & 7;
  int xy = x ^ y;
  return ((xy & 1) << 5) | ((x & 1) << 4) | ((xy & 2) << 2) | ((x & 2) << 1) | ((xy & 4) >> 1) | ((x & 4) >> 2);
}

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// Ink density of the photo at a css position, sampled over a cell of the given css size.
float density(vec2 css, float cellCss, float detail) {
  vec2 uv = (css - uMap.xy) * uMap.zw;
  // Past the bottom of the photo only the road continues, as its last rows repeated.
  if (uv.y > 1.0) {
    if (uv.x < ROAD_U0 || uv.x > ROAD_U1) return 0.0;
    uv.y = STRIP_V0 + mod(uv.y - 1.0, 1.0 - STRIP_V0);
  }
  float lod = log2(max(1.0, cellCss * uTexel));
  float l = textureLod(uTex, uv, lod).r;
  // Tone curve (see TONE). Resolved detail keeps more of the low range, so the lens shows the asphalt.
  float lo = uTone.x - 0.06 * detail;
  float d = clamp((l - lo) / (uTone.y - lo), 0.0, 1.0);
  return pow(d, uTone.z * (1.0 - 0.2 * detail));
}

float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
  return length(p - a - ab * t);
}

void main() {
  vec2 dev = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 css = dev / uDpr;

  // Where the photo may put ink (mirrors maskAt in JS): it appears below the nav, clears around every
  // line of the words and dissolves to nothing at the bottom edge, so the next section starts on plain
  // ground. Each edge is jittered per grain, only ever away from the words and the bottom, so it frays
  // like spilled grain instead of a straight line, and the product is eased so the ends are very sparse.
  float j = hash(floor(dev / max(1.0, floor(2.0 * uDpr + 0.5)))) * FRAY;
  float u = (css.x - uMap.x) * uMap.z;
  bool road = u >= ROAD_U0 && u <= ROAD_U1;
  float fade = smoothstep(uFade.x, uFade.y, css.y - j * 0.4) * (road
    ? 1.0 - smoothstep(uRoad.x, uRoad.y, css.y + j)
    : 1.0 - smoothstep(uFade.z, uFade.w, css.y + j));
  float dist = 1e5;
  for (int i = 0; i < ${MAX_RECTS}; i++) {
    if (i >= uRectCount) break;
    vec4 r = uRects[i];
    vec2 q = max(max(r.xy - css, css - r.zw), 0.0);
    dist = min(dist, length(q));
  }
  fade *= smoothstep(uClear.x, uClear.y, dist - j * 0.5);
  fade *= fade;
  if (fade <= 0.0) { outColor = vec4(uBg, 1.0); return; }

  // How resolved this spot is: the lens around the pointer, or the idle sweep passing.
  float lens = uPointer.z * (1.0 - smoothstep(LENS_INNER, LENS_OUTER, length(css - uPointer.xy)));
  float band = uBand.y * (1.0 - smoothstep(0.0, 90.0, abs(css.x - uBand.x)));
  float resolve = clamp(max(lens, band), 0.0, 1.0);

  // The wake: recent pointer path, thickest where it is youngest.
  float wake = 0.0;
  bool nearTrail = all(greaterThanEqual(css, uTrailBox.xy)) && all(lessThanEqual(css, uTrailBox.zw));
  for (int i = 0; i < ${TRAIL - 1}; i++) {
    if (!nearTrail) break;
    vec4 a = uTrail[i];
    vec4 b = uTrail[i + 1];
    float life = min(a.z, b.z);
    if (life <= 0.0) continue;
    float w = 10.0 + 34.0 * life;
    float d = segDist(css, a.xy, b.xy);
    wake = max(wake, life * (1.0 - smoothstep(w * 0.3, w, d)));
  }

  // Coarse grain is 2 css px, resolved grain is 1 css px; both snapped to whole device px.
  float coarse = max(1.0, floor(2.0 * uDpr + 0.5));
  float fine = max(1.0, floor(uDpr + 0.5));
  ivec2 ci = ivec2(floor(dev / coarse));
  ivec2 fi = ivec2(floor(dev / fine));

  // Which grain draws this pixel: an ordered pattern of its own, so the lens edge is dithered too.
  float pick = (float(bayer8(fi + ivec2(3, 5))) + 0.5) / 64.0;
  bool useFine = resolve > pick;

  float cell = useFine ? fine : coarse;
  ivec2 idx = useFine ? fi : ci;
  vec2 center = (vec2(idx) + 0.5) * cell / uDpr;
  float d = density(center, cell / uDpr, useFine ? resolve : 0.0) * fade;
  float t = (float(bayer8(idx)) + 0.5) / 64.0;

  // In the wake the ordered threshold turns to live noise in a larger grain: the cursor stirs the dots.
  vec2 gi = floor(dev / (coarse * 1.5));
  float n = hash(gi + floor(uTime * 14.0) * 17.0);
  float g = wake * fade;
  t = mix(t, n, g);
  d = mix(d, d * 0.6 + 0.24, g * 0.7);

  bool ink = d > t;
  vec3 col = ink ? uInk : uBg;
  // A few grains in the youngest part of the wake take the paint colour.
  if (ink && g > 0.35 && hash(gi * 1.7 + floor(uTime * 9.0)) < (g - 0.35) * 0.45) col = uAccent;
  outColor = vec4(col, 1.0);
}
`
  .replace("FRAY", FRAY.toFixed(1))
  .replaceAll("ROAD_U0", ROAD_U0.toFixed(4))
  .replaceAll("ROAD_U1", ROAD_U1.toFixed(4))
  .replaceAll("STRIP_V0", STRIP_V0.toFixed(4))
  .replace("LENS_INNER", (LENS * 0.55).toFixed(1))
  .replace("LENS_OUTER", LENS.toFixed(1));

/* ------------------------------------------------------------------------------------------------ */
/* Theme                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

type Rgb = [number, number, number];
type Colors = { dark: boolean; bg: Rgb; ink: Rgb; accent: Rgb };

let probe: CanvasRenderingContext2D | null = null;
/** Any CSS colour (hex, rgb(), oklch()) to 0..1 RGB, by painting one pixel. */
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
    // Yellow on night; the darker accent ink by day, where yellow dots would vanish on the pale page.
    accent: toRgb(v(dark ? "--paint" : "--paint-ink"), [1, 0.78, 0.17]),
  };
}

/* ------------------------------------------------------------------------------------------------ */
/* Layout: where the photo sits and where it fades out                                              */
/* ------------------------------------------------------------------------------------------------ */

type Box = { x0: number; y0: number; x1: number; y1: number };

type Layout = {
  width: number;
  height: number;
  wide: boolean;
  /** Cover crop: drawn image size and offset, CSS px (before drift). */
  dw: number;
  dh: number;
  ox: number;
  oy: number;
  /** Ink fades in from `topA` to `topB` below the nav, and dissolves from `botA` to nothing at `botB`. */
  topA: number;
  topB: number;
  botA: number;
  botB: number;
  /** Inside the road corridor the dissolve runs later, from `roadA` to nothing at `roadB` (the bottom edge). */
  roadA: number;
  roadB: number;
  /** The clearing around the words: no ink within `clearIn` of a text box, full ink past `clearOut`. */
  clearIn: number;
  clearOut: number;
  /** Text boxes relative to the canvas, flat (x0, y0, x1, y1) for the shader, and their union. */
  rects: Float32Array;
  count: number;
  copy: Box;
};

const IMG_W = 1600;
const IMG_H = 900;

/**
 * The boxes the words actually cover: one per line of text (title lines, lead lines) and one per button,
 * relative to `origin`. The grain clears around these, so it can come right up to the shape of the words.
 */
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

function computeLayout(canvas: HTMLElement, copyEl: Element | null, rects: Float32Array): Layout {
  const r = canvas.getBoundingClientRect();
  const width = Math.max(1, Math.round(r.width));
  const height = Math.max(1, Math.round(r.height));
  const wide = window.matchMedia("(min-width: 1024px)").matches;
  const count = copyEl ? textBoxes(copyEl, r, rects) : 0;
  const copy: Box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (let i = 0; i < count; i++) {
    copy.x0 = Math.min(copy.x0, rects[i * 4]);
    copy.y0 = Math.min(copy.y0, rects[i * 4 + 1]);
    copy.x1 = Math.max(copy.x1, rects[i * 4 + 2]);
    copy.y1 = Math.max(copy.y1, rects[i * 4 + 3]);
  }
  if (!count) Object.assign(copy, { x0: 0, y0: height * 0.6, x1: width, y1: height });

  // The grain dissolves to nothing a little below the top of the words, so the photo only has to cover
  // down to there (plus a bleed so the drift never shows an edge). That leaves room to lift the
  // intersection into the open ground above the words instead of centring it on the whole hero.
  const nav = 65;
  // Wide screens: the words sit in the bottom left, so the plan dissolves over the lower part of the hero
  // beside them. Phones: the words span the width, so it dissolves just above and into them.
  const botA = wide ? height * 0.5 : Math.min(copy.y0 - 80, height * 0.6);
  const botB = wide ? height * 0.84 : Math.min(height - 6, copy.y0 + (height - copy.y0) * 0.5);
  const bleed = 28;
  const s = Math.max((width + bleed * 2) / IMG_W, (botB + bleed * 2) / IMG_H);
  const dw = IMG_W * s;
  const dh = IMG_H * s;
  // The intersection sits in the open ground beside the words (above them on phones), clamped so the
  // photo still covers.
  const targetX = wide ? copy.x1 + (width - copy.x1) * 0.5 : width * 0.5;
  const targetY = nav + ((wide ? botB : copy.y0) - nav) * 0.5;
  const ox = Math.min(-bleed, Math.max(width + bleed - dw, targetX - FOCUS_U * dw));
  const oy = Math.min(-bleed, Math.max(botB + bleed - dh, targetY - FOCUS_V * dh));

  return {
    width,
    height,
    wide,
    dw,
    dh,
    ox,
    oy,
    topA: nav + 2,
    topB: nav + 56,
    botA,
    botB,
    // Phones: the words span the width and the road would only leave stray grains between them, so it
    // dissolves with everything else.
    roadA: wide ? Math.min(botB, height - 170) : botA,
    roadB: wide ? height - 4 : botB,
    clearIn: wide ? 16 : 12,
    clearOut: wide ? 104 : 64,
    rects,
    count,
    copy,
  };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / Math.max(1e-3, b - a)));
  return t * t * (3 - 2 * t);
};

/** 0 to 1: how much ink the mask lets through at a CSS point. `j` is the fray, 0 to FRAY. Mirrors the shader. */
function maskAt(l: Layout, x: number, y: number, j = 0) {
  const u = (x - l.ox) / l.dw;
  const road = u >= ROAD_U0 && u <= ROAD_U1;
  let m = smooth(l.topA, l.topB, y - j * 0.4) * (1 - (road ? smooth(l.roadA, l.roadB, y + j) : smooth(l.botA, l.botB, y + j)));
  if (m <= 0) return 0;
  let dist = 1e5;
  for (let i = 0; i < l.count; i++) {
    const qx = Math.max(l.rects[i * 4] - x, x - l.rects[i * 4 + 2], 0);
    const qy = Math.max(l.rects[i * 4 + 1] - y, y - l.rects[i * 4 + 3], 0);
    dist = Math.min(dist, Math.hypot(qx, qy));
  }
  m *= smooth(l.clearIn, l.clearOut, dist - j * 0.5);
  return m * m;
}

/* ------------------------------------------------------------------------------------------------ */
/* 2D fallback: the same dither, computed once on the CPU, still                                    */
/* ------------------------------------------------------------------------------------------------ */

const BAYER = (() => {
  const m = new Float32Array(64);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const xy = x ^ y;
      const v = ((xy & 1) << 5) | ((x & 1) << 4) | ((xy & 2) << 2) | ((x & 2) << 1) | ((xy & 4) >> 1) | ((x & 4) >> 2);
      m[y * 8 + x] = (v + 0.5) / 64;
    }
  }
  return m;
})();

function drawFallback(ctx: CanvasRenderingContext2D, img: HTMLImageElement, l: Layout, c: Colors) {
  const cell = 2;
  const w = Math.ceil(l.width / cell);
  const h = Math.ceil(l.height / cell);
  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const o = off.getContext("2d", { willReadFrequently: true });
  if (!o) return;
  o.drawImage(img, l.ox / cell, l.oy / cell, l.dw / cell, l.dh / cell);
  // The road continues below the photo: repeat the strip of its last rows down to the bottom.
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const sx = ROAD_U0 * iw;
  const sw = (ROAD_U1 - ROAD_U0) * iw;
  const sy = STRIP_V0 * ih;
  const sh = ih - sy;
  const stripH = ((1 - STRIP_V0) * l.dh) / cell;
  for (let y = (l.oy + l.dh) / cell; y < h; y += stripH) {
    o.drawImage(img, sx, sy, sw, sh, (l.ox + ROAD_U0 * l.dw) / cell, y, (sw / iw) * (l.dw / cell), stripH);
  }
  const data = o.getImageData(0, 0, w, h);
  const px = data.data;
  const to255 = (v: Rgb) => v.map((n) => Math.round(n * 255));
  const [ir, ig, ib] = to255(c.ink);
  const [br, bg, bb] = to255(c.bg);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const lum = px[i] / 255;
      let d = lum;
      const [lo, hi, gamma] = c.dark ? TONE.dark : TONE.light;
      d = Math.pow(Math.min(1, Math.max(0, (d - lo) / (hi - lo))), gamma);
      const j = BAYER[((x * 5 + y * 3) & 7) * 8 + ((y * 7) & 7)] * FRAY;
      d *= maskAt(l, (x + 0.5) * cell, (y + 0.5) * cell, j);
      const ink = d > BAYER[(y & 7) * 8 + (x & 7)];
      px[i] = ink ? ir : br;
      px[i + 1] = ink ? ig : bg;
      px[i + 2] = ink ? ib : bb;
      px[i + 3] = 255;
    }
  }
  o.putImageData(data, 0, 0);
  const dpr = ctx.canvas.width / l.width;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, 0, 0, w * cell * dpr, h * cell * dpr);
}

/* ------------------------------------------------------------------------------------------------ */
/* WebGL2                                                                                           */
/* ------------------------------------------------------------------------------------------------ */

type Gl = {
  gl: WebGL2RenderingContext;
  program: WebGLProgram;
  tex: WebGLTexture;
  u: Record<string, WebGLUniformLocation | null>;
};

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    if (process.env.NODE_ENV !== "production") console.warn("dither shader:", gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function setupGl(gl: WebGL2RenderingContext, img: HTMLImageElement): Gl | null {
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

  // One triangle that covers the screen.
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // The photo, uploaded once as a single channel with mipmaps (the coarse grain samples a blurred level).
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const names = [
    "uTex", "uRes", "uDpr", "uMap", "uFade", "uRoad", "uClear", "uRects", "uRectCount", "uInk", "uBg", "uAccent",
    "uPointer", "uBand", "uTrail", "uTrailBox", "uTime", "uTexel", "uTone",
  ];
  const u: Gl["u"] = {};
  for (const n of names) u[n] = gl.getUniformLocation(program, n);
  gl.uniform1i(u.uTex, 0);
  return { gl, program, tex, u };
}

/* ------------------------------------------------------------------------------------------------ */
/* Component                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

/**
 * The dithered photo and its labels. The canvas sits behind the words (pointer-events none, aria-hidden);
 * the labels are real links in a layer above it, placed so they never cover the words or the buttons.
 * Runs only while on screen and the tab is visible, follows the theme, tracks the pointer on the window,
 * paints one still frame under reduced motion, and falls back to a still 2D dither without WebGL2.
 */
export default function DitherScene({ pins }: { pins: DitherPin[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const flatRef = useRef<HTMLCanvasElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const leaderRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const flat = flatRef.current;
    const layer = layerRef.current;
    const svg = leaderRef.current;
    const section = canvas?.closest("section");
    if (!canvas || !flat || !layer || !svg || !section) return;
    const copyEl = section.querySelector("[data-hero-copy]");
    const tags = Array.from(layer.querySelectorAll<HTMLElement>("[data-pin]"));
    const lines = Array.from(svg.querySelectorAll<SVGLineElement>("line"));
    const dots = Array.from(svg.querySelectorAll<SVGCircleElement>("circle"));

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let colors = readColors();
    const rects = new Float32Array(MAX_RECTS * 4);
    let layout = computeLayout(canvas, copyEl, rects);
    let dpr = 1;
    let raf = 0;
    let last = 0;
    let time = 0;
    let onScreen = false;
    let disposed = false;
    let img: HTMLImageElement | null = null;
    let g: Gl | null = null;
    let ctx2d: CanvasRenderingContext2D | null = null;

    // Pointer, eased presence, a tap timer for touch.
    const pointer = { x: -1e4, y: -1e4, active: false, presence: 0, tapUntil: 0 };
    // Drift: the photo leans a few px away from the pointer and breathes slowly when idle.
    let driftX = 0;
    let driftY = 0;
    // Wake: a ring of samples, written into a flat array the shader reads.
    const trail = new Float32Array(TRAIL * 4);
    const box = new Float32Array([1e5, 1e5, -1e5, -1e5]);
    const ring = new Float32Array(TRAIL * 3); // x, y, life
    let head = 0;
    let lastSampleX = -1e4;
    let lastSampleY = -1e4;
    let sinceSample = 0;
    // Label state: where each spot is (CSS px, before drift), whether it is shown, its last emphasis.
    const spotX = new Float32Array(pins.length);
    const spotY = new Float32Array(pins.length);
    const shown = new Uint8Array(pins.length);
    const lit = new Uint8Array(pins.length);
    const litUntil = new Float32Array(pins.length);
    let bandX = -1e4;
    let bandOn = 0;

    /* Labels: place each tag at the end of its leader, keep the ones that fit. */
    const placeLabels = () => {
      const l = layout;
      const boxes: { x0: number; y0: number; x1: number; y1: number }[] = [];
      const pad = 10;
      const navClear = 65 + 12;
      const bottomClear = l.height - (l.wide ? 104 : 24);
      for (let i = 0; i < pins.length; i++) {
        const p = pins[i];
        const sx = l.ox + p.u * l.dw;
        const sy = l.oy + p.v * l.dh;
        spotX[i] = sx;
        spotY[i] = sy;
        const tag = tags[i];
        const tw = tag.offsetWidth;
        const th = tag.offsetHeight;
        // On phones the leaders are shorter; the tag flips to the side with room.
        const k = l.wide ? 1 : 0.6;
        let dx = p.dx * k;
        const dy = p.dy * k;
        if (sx + dx + tw > l.width - 12 && dx > 0) dx = -Math.abs(dx);
        if (sx + dx - tw < 12 && dx < 0) dx = Math.abs(dx);
        const tx = dx >= 0 ? sx + dx : sx + dx - tw;
        const ty = sy + dy - th / 2;
        const box = { x0: tx - pad, y0: ty - pad, x1: tx + tw + pad, y1: ty + th + pad };
        const inView = sx > 8 && sx < l.width - 8 && sy > navClear && sy < bottomClear;
        const inInk = maskAt(l, sx, sy) > 0.5;
        const fits = tx > 12 && tx + tw < l.width - 12 && ty > navClear && ty + th < bottomClear;
        // Keep clear of every line of the words, with room to spare.
        const m = 28;
        let clearCopy = true;
        for (let r = 0; r < l.count && clearCopy; r++) {
          const [x0, y0, x1, y1] = l.rects.subarray(r * 4, r * 4 + 4);
          clearCopy = box.x0 > x1 + m || box.y0 > y1 + m || box.x1 < x0 - m || box.y1 < y0 - m;
        }
        const clearOthers = boxes.every((b) => box.x0 > b.x1 || box.x1 < b.x0 || box.y0 > b.y1 || box.y1 < b.y0);
        // Phones get two labels at most, so the small picture stays a picture.
        const room = l.wide || boxes.length < 2;
        const ok = room && inView && inInk && fits && clearCopy && clearOthers;
        shown[i] = ok ? 1 : 0;
        tag.dataset.shown = ok ? "true" : "false";
        tag.tabIndex = ok ? 0 : -1;
        if (ok) tag.removeAttribute("aria-hidden");
        else tag.setAttribute("aria-hidden", "true");
        tag.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)`;
        lines[i].setAttribute("x1", sx.toFixed(1));
        lines[i].setAttribute("y1", sy.toFixed(1));
        lines[i].setAttribute("x2", (dx >= 0 ? tx : tx + tw).toFixed(1));
        lines[i].setAttribute("y2", (ty + th / 2).toFixed(1));
        lines[i].style.display = ok ? "" : "none";
        dots[i].setAttribute("cx", sx.toFixed(1));
        dots[i].setAttribute("cy", sy.toFixed(1));
        dots[i].style.display = ok ? "" : "none";
        if (ok) boxes.push(box);
      }
    };

    const setLit = (i: number, on: boolean) => {
      if ((lit[i] === 1) === on) return;
      lit[i] = on ? 1 : 0;
      tags[i].dataset.lit = on ? "true" : "false";
      dots[i].dataset.lit = on ? "true" : "false";
    };

    /* Rendering */
    const uploadStatic = () => {
      if (!g) return;
      const { gl, u } = g;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.uRes, canvas.width, canvas.height);
      gl.uniform1f(u.uDpr, dpr);
      gl.uniform4f(u.uFade, layout.topA, layout.topB, layout.botA, layout.botB);
      gl.uniform2f(u.uRoad, layout.roadA, layout.roadB);
      gl.uniform2f(u.uClear, layout.clearIn, layout.clearOut);
      gl.uniform4fv(u.uRects, layout.rects);
      gl.uniform1i(u.uRectCount, layout.count);
      gl.uniform3f(u.uInk, colors.ink[0], colors.ink[1], colors.ink[2]);
      gl.uniform3f(u.uBg, colors.bg[0], colors.bg[1], colors.bg[2]);
      gl.uniform3f(u.uAccent, colors.accent[0], colors.accent[1], colors.accent[2]);
      gl.uniform1f(u.uTexel, IMG_W / layout.dw);
      const tone = colors.dark ? TONE.dark : TONE.light;
      gl.uniform3f(u.uTone, tone[0], tone[1], tone[2]);
    };

    const render = () => {
      if (g) {
        const { gl, u } = g;
        const ox = layout.ox + driftX;
        const oy = layout.oy + driftY;
        gl.uniform4f(u.uMap, ox, oy, 1 / layout.dw, 1 / layout.dh);
        gl.uniform3f(u.uPointer, pointer.x, pointer.y, pointer.presence);
        gl.uniform2f(u.uBand, bandX, bandOn);
        gl.uniform4fv(u.uTrail, trail);
        gl.uniform4fv(u.uTrailBox, box);
        gl.uniform1f(u.uTime, time);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (canvas.dataset.on !== "1") canvas.dataset.on = "1";
      } else if (ctx2d && img) {
        drawFallback(ctx2d, img, layout, colors);
        flat.dataset.on = "1";
      }
      layer.style.transform = `translate3d(${driftX.toFixed(2)}px, ${driftY.toFixed(2)}px, 0)`;
      if (layer.dataset.on !== "1") layer.dataset.on = "1";
    };

    const step = (dt: number) => {
      time += dt;
      const now = performance.now();
      if (pointer.tapUntil && now > pointer.tapUntil) {
        pointer.active = false;
        pointer.tapUntil = 0;
      }
      pointer.presence += ((pointer.active ? 1 : 0) - pointer.presence) * (1 - Math.exp(-dt * 5));

      // Drift: away from the pointer by up to 10 px, and a slow figure when idle.
      const cx = layout.width / 2;
      const cy = layout.height / 2;
      const px = pointer.presence * Math.max(-1, Math.min(1, (pointer.x - cx) / cx));
      const py = pointer.presence * Math.max(-1, Math.min(1, (pointer.y - cy) / cy));
      const tx = -px * 10 + Math.sin(time * 0.11) * 8 * (1 - pointer.presence);
      const ty = -py * 8 + Math.sin(time * 0.083 + 1.3) * 6 * (1 - pointer.presence);
      const ease = 1 - Math.exp(-dt * 2.2);
      driftX += (tx - driftX) * ease;
      driftY += (ty - driftY) * ease;

      // Wake: age every sample, add one when the pointer has moved far enough.
      for (let i = 0; i < TRAIL; i++) ring[i * 3 + 2] = Math.max(0, ring[i * 3 + 2] - dt * 0.6);
      // At most 30 samples a second, so the ring holds at least a second of path however fast it moves.
      sinceSample += dt;
      if (pointer.active && sinceSample > 1 / 30 && Math.hypot(pointer.x - lastSampleX, pointer.y - lastSampleY) > 10) {
        sinceSample = 0;
        // A jump (the pointer left and came back elsewhere) gets a dead sample, so no wake bridges the gap.
        if (Math.hypot(pointer.x - lastSampleX, pointer.y - lastSampleY) > 160) {
          head = (head + 1) % TRAIL;
          ring[head * 3] = pointer.x;
          ring[head * 3 + 1] = pointer.y;
          ring[head * 3 + 2] = 0;
        }
        head = (head + 1) % TRAIL;
        ring[head * 3] = pointer.x;
        ring[head * 3 + 1] = pointer.y;
        ring[head * 3 + 2] = 1;
        lastSampleX = pointer.x;
        lastSampleY = pointer.y;
      }
      // Newest first, so neighbouring entries are neighbouring points on the path. Track the live bounds.
      box[0] = box[1] = 1e5;
      box[2] = box[3] = -1e5;
      for (let k = 0; k < TRAIL; k++) {
        const j = (head - k + TRAIL) % TRAIL;
        const x = ring[j * 3];
        const y = ring[j * 3 + 1];
        const life = ring[j * 3 + 2];
        trail[k * 4] = x;
        trail[k * 4 + 1] = y;
        trail[k * 4 + 2] = life;
        trail[k * 4 + 3] = 0;
        if (life > 0) {
          box[0] = Math.min(box[0], x - 48);
          box[1] = Math.min(box[1], y - 48);
          box[2] = Math.max(box[2], x + 48);
          box[3] = Math.max(box[3], y + 48);
        }
      }

      // Idle sweep: a band crosses the plan, then rests.
      const phase = (time % BAND_PERIOD) / BAND_PERIOD;
      const start = 0;
      if (phase < BAND_TRAVEL) {
        const t = phase / BAND_TRAVEL;
        const e = t * t * (3 - 2 * t);
        bandX = start - 120 + (layout.width + 240 - start) * e;
        bandOn = Math.min(1, Math.sin(Math.PI * t) * 3) * (1 - pointer.presence);
      } else {
        bandOn = 0;
      }

      // Emphasis: the pointer near a spot, the sweep passing it, or a tap on it.
      for (let i = 0; i < pins.length; i++) {
        if (!shown[i]) {
          setLit(i, false);
          continue;
        }
        const sx = spotX[i] + driftX;
        const sy = spotY[i] + driftY;
        const near = pointer.presence > 0.3 && Math.hypot(pointer.x - sx, pointer.y - sy) < LENS * 0.8;
        const swept = bandOn > 0.4 && Math.abs(bandX - sx) < 60;
        if (near || swept) litUntil[i] = time + (swept ? 1.6 : 0.4);
        setLit(i, time < litUntil[i]);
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
      // Reduced motion, or the fallback: one frame, no sweep, no drift.
      bandOn = 0;
      driftX = driftY = 0;
      for (let i = 0; i < pins.length; i++) setLit(i, false);
      render();
    };

    const ready = () => !!img && (!!g || !!ctx2d);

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

    // The words moved (their entrance finished, fonts arrived, a line rewrapped): re-measure, no resize.
    const measure = () => {
      if (disposed) return;
      layout = computeLayout(canvas, copyEl, rects);
      placeLabels();
      uploadStatic();
      if (!raf && ready()) still();
    };

    const resize = () => {
      layout = computeLayout(canvas, copyEl, rects);
      dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      canvas.width = flat.width = Math.max(1, Math.round(layout.width * dpr));
      canvas.height = flat.height = Math.max(1, Math.round(layout.height * dpr));
      svg.setAttribute("viewBox", `0 0 ${layout.width} ${layout.height}`);
      placeLabels();
      uploadStatic();
      if (!raf && ready()) still();
    };

    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const inside = x >= 0 && y >= 0 && x <= r.width && y <= r.height;
      if (e.pointerType === "mouse") {
        pointer.x = x;
        pointer.y = y;
        pointer.active = inside;
        pointer.tapUntil = 0;
      } else if (e.type === "pointerdown" && inside) {
        // Touch and pen: a tap lights the spot for a moment. Start the wake fresh there.
        pointer.x = x;
        pointer.y = y;
        lastSampleX = lastSampleY = -1e4;
        pointer.active = true;
        pointer.tapUntil = performance.now() + 1400;
      }
    };
    const leave = (e: PointerEvent) => {
      // A lifted finger also "leaves" the page; a tap keeps its light until its timer runs out.
      if (e.pointerType === "mouse") pointer.active = false;
    };

    const start = () => {
      if (disposed || !img) return;
      const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: "low-power" });
      g = gl ? setupGl(gl, img) : null;
      // No WebGL2 (or the shader failed): the still 2D dither, on its own canvas, since a canvas that
      // already holds a WebGL context cannot give a 2D one.
      if (!g) ctx2d = flat.getContext("2d");
      resize();
      sync();
    };

    const onLost = (e: Event) => {
      e.preventDefault();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      g = null;
      // Until the context comes back, show the still 2D dither in its place.
      ctx2d = flat.getContext("2d");
      canvas.dataset.on = "0";
      sync();
    };
    const onRestored = () => {
      const gl = canvas.getContext("webgl2");
      if (gl && img) g = setupGl(gl, img);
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
    // Label widths change once the mono font arrives.
    void document.fonts?.ready.then(measure);
    // The title lines rise into place on load; measure again once each entrance ends.
    copyEl?.addEventListener("animationend", measure);

    const image = new Image();
    image.decoding = "async";
    image.src = window.matchMedia("(min-width: 768px)").matches ? SRC : SRC_SM;
    image
      .decode()
      .then(() => {
        img = image;
        start();
      })
      .catch(() => {
        /* No photo: the hero stays plain, the words are unaffected. */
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
      copyEl?.removeEventListener("animationend", measure);
      reduce.removeEventListener("change", sync);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (g) {
        g.gl.deleteTexture(g.tex);
        g.gl.deleteProgram(g.program);
      }
    };
  }, [pins]);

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
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-700 ease-road data-[on='1']:opacity-100"
      >
        <svg ref={leaderRef} aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
          {pins.map((p) => (
            <g key={p.slug}>
              <line className="stroke-ink" strokeWidth={1} vectorEffect="non-scaling-stroke" />
              <circle
                r={4.5}
                className="fill-bg stroke-ink transition-[fill,stroke] duration-300 ease-road data-[lit=true]:fill-paint data-[lit=true]:stroke-paint-ink"
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          ))}
        </svg>
        {pins.map((p) => (
          <Link
            key={p.slug}
            href={`/research#${p.slug}`}
            data-pin=""
            data-shown="false"
            tabIndex={-1}
            aria-hidden="true"
            className={cn(
              "group/pin absolute top-0 left-0 flex min-h-11 flex-col justify-center rounded border border-line-strong bg-bg px-2.5 py-1.5",
              "pointer-events-auto transition-[background-color,border-color] duration-150 ease-road",
              "hover:bg-raised data-[shown=false]:invisible",
            )}
          >
            <span
              className={cn(
                "font-mono text-meta whitespace-nowrap text-ink",
                "underline decoration-transparent decoration-2 underline-offset-4 transition-[text-decoration-color] duration-300 ease-road",
                "group-data-[lit=true]/pin:decoration-paint-ink group-hover/pin:decoration-paint-ink group-hover/pin:[text-decoration-style:dashed]",
                "group-focus-visible/pin:decoration-paint-ink group-focus-visible/pin:[text-decoration-style:dashed]",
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
