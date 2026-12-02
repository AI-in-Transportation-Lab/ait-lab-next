/**
 * WebGL2 for the ASCII camera hero, in three passes:
 * 1. scene: the highway drawn as plain brightness (no colour) into an offscreen texture, with mipmaps;
 * 2. cells: one pixel per character cell, deciding the glyph for that cell from the scene under it. Where
 *    the scene has a clear edge the glyph follows its direction (- / | \ _); elsewhere a brightness ramp;
 *    vehicle lights are their own glyphs in the accent. Run for the coarse grid, and for a grid of half-size
 *    cells inside the lens only;
 * 3. glyphs: every screen pixel looks up its cell and draws that glyph from an atlas of Overpass Mono,
 *    the lens showing the fine grid, and the detection overlay (written on the CPU) on top.
 */
import { FOG, KIND, LAMP_ARM, LAMP_STEP, LAMP_Z0, MAX_VEHICLES, type QuadSink } from "./ascii-world";

/** Text boxes the glyphs thin out around. Must match the cell shader. */
export const MAX_RECTS = 20;
/** Vehicle lights, two per vehicle. */
export const MAX_LIGHTS = MAX_VEHICLES * 2;
/** Floats per scene vertex: x, y, z, shade, kind. */
export const VERT_FLOATS = 5;

/** Character codes the cell shader picks from (index = code - 32 in the atlas). */
export const ATLAS_FIRST = 32;
export const ATLAS_COUNT = 95;

/* ------------------------------------------------------------------------------------------------ */
/* Shaders                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

const SCENE_VERT = `#version 300 es
in vec3 aPos;
in float aShade;
in float aKind;
uniform mat4 uVP;
out vec3 vW;
out float vShade;
flat out int vKind;
void main() {
  vW = aPos;
  vShade = aShade;
  vKind = int(aKind + 0.5);
  gl_Position = uVP * vec4(aPos, 1.0);
}
`;

const SCENE_FRAG = `#version 300 es
precision highp float;
in vec3 vW;
in float vShade;
flat in int vKind;
uniform vec3 uEye;
uniform vec4 uCars[${MAX_VEHICLES}]; // x, z, direction (+1 toward the camera), on
uniform int uCarCount;
out vec4 outColor;

void main() {
  float l = vShade;
  vec3 w = vW;
  float d = distance(w, uEye);
  if (vKind == ${KIND.road} || vKind == ${KIND.paint}) {
    // Pools of light under the street lights.
    float zk = ${LAMP_Z0.toFixed(1)} - ${LAMP_STEP.toFixed(1)} * floor((${LAMP_Z0.toFixed(1)} - w.z) / ${LAMP_STEP.toFixed(1)} + 0.5);
    float dz = w.z - zk;
    float dx = abs(w.x) - ${LAMP_ARM.toFixed(2)};
    float pool = exp(-(dx * dx + dz * dz) / 110.0);
    // Headlight beams on the road ahead of each vehicle.
    float beam = 0.0;
    for (int i = 0; i < ${MAX_VEHICLES}; i++) {
      if (i >= uCarCount) break;
      vec4 c = uCars[i];
      float ahead = (w.z - c.y) * c.z;
      if (ahead < 1.5 || ahead > 46.0) continue;
      float wid = 0.9 + ahead * 0.05;
      float lat = (w.x - c.x) / wid;
      float along = (ahead - 14.0) / 13.0;
      beam += exp(-lat * lat * 0.5 - along * along) * c.w;
    }
    l += pool * 0.035 + min(beam, 1.0) * 0.07;
  } else if (vKind == ${KIND.grass}) {
    // A sparse speckle of verge, so the dark ground reads as ground.
    l = 0.01;
  }
  l *= exp(-d / ${FOG.toFixed(1)});
  if (vKind == ${KIND.lamp}) l = exp(-d / ${(FOG * 3).toFixed(1)});
  outColor = vec4(l, 0.0, 0.0, 1.0);
}
`;

const FULL_VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

/*
 * Glyph indices (code - 32): space 0, . 14, : 26, ; 27, = 29, + 11, * 10, # 3, % 5, @ 32,
 * - 13, _ 63, | 92, / 15, \\ 60, o 79, O 47, ' 7.
 */
const CELL_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform vec2 uCss;        // canvas size, css px
uniform vec2 uCell;       // cell size, css px
uniform float uSceneScale; // scene texels per css px
uniform vec4 uLights[${MAX_LIGHTS}]; // css x, css y, radius css, strength
uniform int uLightCount;
uniform vec4 uRects[${MAX_RECTS}];
uniform int uRectCount;
uniform vec4 uFade;       // top fade (from, to), bottom dissolve (from, to), css y
uniform vec2 uClear;      // clearing around the words (inner, outer), css px
uniform float uSeed;
out vec4 outColor;

const int RAMP[10] = int[10](0, 14, 26, 27, 29, 11, 10, 3, 5, 32);

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float lum(vec2 css, float lod) {
  vec2 uv = vec2(css.x / uCss.x, 1.0 - css.y / uCss.y);
  return textureLod(uScene, uv, lod).r;
}

void main() {
  // Row 0 is the top row (texel y counts down the screen).
  vec2 c = floor(gl_FragCoord.xy);
  vec2 p0 = c * uCell;
  vec2 mid = p0 + 0.5 * uCell;

  // Which cells may hold a character: none under the nav, thinning to none around the words and at the
  // hero's bottom edge. A cell is dropped when its own fixed random number is above the mask, so the
  // thinning is stochastic but steady (no flicker as the picture moves).
  float m = smoothstep(uFade.x, uFade.y, mid.y) * (1.0 - smoothstep(uFade.z, uFade.w, mid.y));
  float dist = 1e5;
  for (int i = 0; i < ${MAX_RECTS}; i++) {
    if (i >= uRectCount) break;
    vec4 r = uRects[i];
    vec2 q = max(max(r.xy - mid, mid - r.zw), 0.0);
    dist = min(dist, length(q));
  }
  m *= smoothstep(uClear.x, uClear.y, dist);
  if (hash(c * 1.37 + uSeed) >= m * m * (3.0 - 2.0 * m)) { outColor = vec4(0.0); return; }

  // Vehicle lights: the accent, a bigger glyph for nearer and brighter ones.
  float e = 0.0;
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uLightCount) break;
    vec4 L = uLights[i];
    vec2 dd = (mid - L.xy) / vec2(max(L.z, uCell.x * 0.5), max(L.z, uCell.y * 0.5));
    e = max(e, L.w * (1.0 - smoothstep(0.55, 1.15, length(dd))));
  }
  if (e > 0.22) {
    int g = e > 0.78 ? 47 : e > 0.5 ? 79 : 14;
    outColor = vec4(float(g) / 255.0, 1.0, 1.0, 1.0);
    return;
  }

  // 5 by 5 samples over the cell, at a mip level that matches their spacing.
  float lod = log2(max(1.0, uCell.x * 0.25 * uSceneScale));
  float s[25];
  float mean = 0.0;
  float lo = 1.0;
  float hi = 0.0;
  for (int j = 0; j < 5; j++) {
    for (int i = 0; i < 5; i++) {
      float v = lum(p0 + uCell * vec2(float(i), float(j)) * 0.25, lod);
      s[j * 5 + i] = v;
      mean += v;
      lo = min(lo, v);
      hi = max(hi, v);
    }
  }
  mean /= 25.0;

  // Structure tensor over the 4 by 4 sub-squares, with y gradients scaled to the cell's aspect, so the
  // orientation is the one seen on screen. Its main axis gives the edge direction whatever the sign of
  // the edge, so a thin bright line (a lane line) reads as a line, not as two opposite edges.
  float jxx = 0.0, jyy = 0.0, jxy = 0.0, wy = 0.0, wsum = 0.0;
  float k = uCell.x / uCell.y;
  for (int j = 0; j < 4; j++) {
    for (int i = 0; i < 4; i++) {
      float a = s[j * 5 + i], b = s[j * 5 + i + 1], cc = s[j * 5 + i + 5], d = s[j * 5 + i + 6];
      float gx = (b + d - a - cc) * 0.5;
      float gy = (cc + d - a - b) * 0.5 * k;
      jxx += gx * gx;
      jyy += gy * gy;
      jxy += gx * gy;
    }
  }
  for (int j = 0; j < 5; j++) {
    for (int i = 0; i < 5; i++) {
      float v = max(0.0, s[j * 5 + i] - lo);
      wy += v * float(j);
      wsum += v;
    }
  }
  float energy = jxx + jyy;
  float coh = sqrt((jxx - jyy) * (jxx - jyy) + 4.0 * jxy * jxy) / max(energy, 1e-6);
  float contrast = hi - lo;

  int g = 0;
  float tone = 0.0;
  if (contrast > 0.09 && coh > 0.55 && energy > 0.004) {
    // Gradient angle, then the edge runs at right angles to it. y points down the screen.
    float phi = 0.5 * atan(2.0 * jxy, jxx - jyy);
    float th = mod(phi + 1.5707963, 3.1415926);
    float deg = degrees(th);
    if (deg < 22.5 || deg >= 157.5) {
      float cy = wsum > 1e-5 ? wy / wsum / 4.0 : 0.5;
      g = cy > 0.68 ? 63 : 13;
    } else if (deg < 67.5) g = 60;
    else if (deg < 112.5) g = 92;
    else g = 15;
    tone = clamp(hi * 1.5 + 0.2, 0.35, 1.0);
  } else {
    float v = pow(clamp((mean - 0.035) * 2.6, 0.0, 1.0), 0.85);
    int idx = int(min(9.0, floor(v * 10.0)));
    g = RAMP[idx];
    tone = 0.45 + 0.55 * v;
  }
  if (g == 0) { outColor = vec4(0.0); return; }
  outColor = vec4(float(g) / 255.0, tone, 0.0, 1.0);
}
`;

const GLYPH_FRAG = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uCoarse;
uniform sampler2D uFine;
uniform sampler2D uOverlay;
uniform sampler2D uAtlasC;
uniform sampler2D uAtlasF;
uniform ivec2 uCellC;     // device px
uniform ivec2 uCellF;
uniform vec2 uRes;
uniform vec4 uLens;       // device px x0, y0, x1, y1 (empty when x1 <= x0)
uniform float uDpr;
uniform vec3 uInk;
uniform vec3 uBg;
uniform vec3 uAccent;
out vec4 outColor;

void main() {
  ivec2 d = ivec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 dv = vec2(d) + 0.5;
  bool inLens = uLens.z > uLens.x && all(greaterThanEqual(dv, uLens.xy)) && all(lessThan(dv, uLens.zw));
  ivec2 cc = d / uCellC;
  ivec2 lc = d - cc * uCellC;
  vec3 col = uBg;

  float ov = texelFetch(uOverlay, cc, 0).r * 255.0;
  if (ov > 0.5) {
    // The model layer: detection brackets and readouts (accent), the lens label (ink, codes + 128).
    int code = int(ov + 0.5);
    bool ink = code >= 128;
    int g = (ink ? code - 128 : code) - ${ATLAS_FIRST};
    float a = texelFetch(uAtlasC, ivec2(g * uCellC.x + lc.x, lc.y), 0).r;
    col = mix(uBg, ink ? uInk : uAccent, a);
  } else {
    vec4 cell;
    float a;
    if (inLens) {
      ivec2 fc = d / uCellF;
      ivec2 lf = d - fc * uCellF;
      cell = texelFetch(uFine, fc, 0);
      int g = int(cell.r * 255.0 + 0.5);
      a = texelFetch(uAtlasF, ivec2(g * uCellF.x + lf.x, lf.y), 0).r;
    } else {
      cell = texelFetch(uCoarse, cc, 0);
      int g = int(cell.r * 255.0 + 0.5);
      a = texelFetch(uAtlasC, ivec2(g * uCellC.x + lc.x, lc.y), 0).r;
    }
    col = mix(uBg, cell.b > 0.5 ? uAccent : uInk, a * cell.g);
  }

  // The lens frame: a hairline, with heavier corners.
  if (uLens.z > uLens.x) {
    float t = max(1.0, floor(uDpr + 0.5));
    vec2 lo = uLens.xy - t;
    vec2 hi = uLens.zw + t;
    if (all(greaterThanEqual(dv, lo)) && all(lessThan(dv, hi)) && !inLens) {
      vec2 fromLo = dv - lo;
      vec2 toHi = hi - dv;
      vec2 edge = min(fromLo, toHi);
      float arm = 14.0 * uDpr;
      bool corner = edge.x < arm && edge.y < arm;
      col = mix(col, uInk, corner ? 1.0 : 0.45);
    } else if (inLens) {
      // Corner ticks drawn inside too, so the corners read as brackets.
      vec2 fromLo = dv - uLens.xy;
      vec2 toHi = uLens.zw - dv;
      vec2 edge = min(fromLo, toHi);
      float arm = 14.0 * uDpr;
      if ((edge.x < t && edge.y < arm) || (edge.y < t && edge.x < arm)) col = uInk;
    }
  }
  outColor = vec4(col, 1.0);
}
`;

/* ------------------------------------------------------------------------------------------------ */
/* Setup                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    if (process.env.NODE_ENV !== "production") console.warn("ascii shader:", gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function link(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string, attribs: string[], names: string[]) {
  const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  attribs.forEach((a, i) => gl.bindAttribLocation(program, i, a));
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (process.env.NODE_ENV !== "production") console.warn("ascii link:", gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  const u: Record<string, WebGLUniformLocation | null> = {};
  for (const n of names) u[n] = gl.getUniformLocation(program, n);
  return { program, u };
}

/** Writes quads as two triangles each into a growing slice of a preallocated array. */
export class TriWriter implements QuadSink {
  n = 0;
  constructor(public data: Float32Array) {}
  private v(x: number, y: number, z: number, s: number, k: number) {
    const o = this.n;
    if (o + VERT_FLOATS > this.data.length) return;
    const d = this.data;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 3] = s;
    d[o + 4] = k;
    this.n = o + VERT_FLOATS;
  }
  quad(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    dx: number, dy: number, dz: number,
    shade: number, kind: number,
  ) {
    this.v(ax, ay, az, shade, kind);
    this.v(bx, by, bz, shade, kind);
    this.v(cx, cy, cz, shade, kind);
    this.v(ax, ay, az, shade, kind);
    this.v(cx, cy, cz, shade, kind);
    this.v(dx, dy, dz, shade, kind);
  }
}

export type GridSize = {
  /** Canvas, device px and CSS px. */
  devW: number;
  devH: number;
  cssW: number;
  cssH: number;
  dpr: number;
  /** Coarse cell, device px (even, so the fine cell is exactly half). */
  cellW: number;
  cellH: number;
  /** Scene texels per CSS px. */
  sceneScale: number;
};

export type FrameIn = {
  vp: Float32Array;
  eye: Float32Array;
  cars: Float32Array;
  carCount: number;
  lights: Float32Array;
  lightCount: number;
  overlay: Uint8Array;
  /** Lens in device px, x0, y0, x1, y1; x1 <= x0 for none. */
  lens: Float32Array;
};

export type Look = {
  ink: [number, number, number];
  bg: [number, number, number];
  accent: [number, number, number];
  rects: Float32Array;
  rectCount: number;
  /** top fade from, to; bottom dissolve from, to (CSS px). */
  fade: [number, number, number, number];
  clear: [number, number];
};

function makeTex(gl: WebGL2RenderingContext) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

export type AsciiGl = ReturnType<typeof createAsciiGl>;

export function createAsciiGl(gl: WebGL2RenderingContext, staticTris: Float32Array, staticCount: number) {
  const scene = link(gl, SCENE_VERT, SCENE_FRAG, ["aPos", "aShade", "aKind"], ["uVP", "uEye", "uCars", "uCarCount"]);
  const cell = link(gl, FULL_VERT, CELL_FRAG, ["aPos"], [
    "uScene", "uCss", "uCell", "uSceneScale", "uLights", "uLightCount", "uRects", "uRectCount", "uFade", "uClear", "uSeed",
  ]);
  const glyph = link(gl, FULL_VERT, GLYPH_FRAG, ["aPos"], [
    "uCoarse", "uFine", "uOverlay", "uAtlasC", "uAtlasF", "uCellC", "uCellF", "uRes", "uLens", "uDpr", "uInk", "uBg", "uAccent",
  ]);
  if (!scene || !cell || !glyph) return null;

  // Full-screen triangle.
  const fullVao = gl.createVertexArray();
  gl.bindVertexArray(fullVao);
  const fullBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, fullBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // Scene geometry: the static road in one buffer, the vehicles in a dynamic one.
  const stride = VERT_FLOATS * 4;
  const bindScene = (buf: WebGLBuffer | null) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 16);
  };
  const staticVao = gl.createVertexArray();
  gl.bindVertexArray(staticVao);
  const staticBuf = gl.createBuffer();
  bindScene(staticBuf);
  gl.bufferData(gl.ARRAY_BUFFER, staticTris.subarray(0, staticCount), gl.STATIC_DRAW);
  const staticVerts = staticCount / VERT_FLOATS;

  const dynVao = gl.createVertexArray();
  gl.bindVertexArray(dynVao);
  const dynBuf = gl.createBuffer();
  bindScene(dynBuf);
  const dynCapacity = MAX_VEHICLES * 2 * 5 * 6 * VERT_FLOATS;
  gl.bufferData(gl.ARRAY_BUFFER, dynCapacity * 4, gl.DYNAMIC_DRAW);
  gl.bindVertexArray(null);

  // Targets.
  const sceneTex = gl.createTexture();
  const depth = gl.createRenderbuffer();
  const sceneFbo = gl.createFramebuffer();
  const coarseTex = makeTex(gl);
  const fineTex = makeTex(gl);
  const coarseFbo = gl.createFramebuffer();
  const fineFbo = gl.createFramebuffer();
  const overlayTex = makeTex(gl);
  const atlasC = makeTex(gl);
  const atlasF = makeTex(gl);

  let size: GridSize | null = null;
  let sw = 1;
  let sh = 1;
  let cols = 1;
  let rows = 1;
  let fcols = 1;
  let frows = 1;
  let atlasReady = false;

  const resize = (s: GridSize) => {
    size = s;
    sw = Math.max(1, Math.round(s.cssW * s.sceneScale));
    sh = Math.max(1, Math.round(s.cssH * s.sceneScale));
    cols = Math.ceil(s.devW / s.cellW);
    rows = Math.ceil(s.devH / s.cellH);
    fcols = Math.ceil(s.devW / (s.cellW / 2));
    frows = Math.ceil(s.devH / (s.cellH / 2));

    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, sw, sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, sw, sh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);

    gl.bindTexture(gl.TEXTURE_2D, coarseTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, coarseFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, coarseTex, 0);
    gl.bindTexture(gl.TEXTURE_2D, fineTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, fcols, frows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fineFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fineTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    gl.bindTexture(gl.TEXTURE_2D, overlayTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, cols, rows, 0, gl.RED, gl.UNSIGNED_BYTE, null);
    return { cols, rows };
  };

  /** Glyph atlases: one row of ATLAS_COUNT cells each, alpha only, at the exact device size of a cell. */
  const setAtlas = (coarse: Uint8Array, fine: Uint8Array) => {
    if (!size) return;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.bindTexture(gl.TEXTURE_2D, atlasC);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, size.cellW * ATLAS_COUNT, size.cellH, 0, gl.RED, gl.UNSIGNED_BYTE, coarse);
    gl.bindTexture(gl.TEXTURE_2D, atlasF);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, (size.cellW / 2) * ATLAS_COUNT, size.cellH / 2, 0, gl.RED, gl.UNSIGNED_BYTE, fine);
    atlasReady = true;
  };

  const runCells = (f: FrameIn, fine: boolean) => {
    if (!size || !cell) return;
    const s = size;
    const cw = (fine ? s.cellW / 2 : s.cellW) / s.dpr;
    const ch = (fine ? s.cellH / 2 : s.cellH) / s.dpr;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fine ? fineFbo : coarseFbo);
    gl.viewport(0, 0, fine ? fcols : cols, fine ? frows : rows);
    if (fine) {
      // Only the cells under the lens.
      const fw = s.cellW / 2;
      const fh = s.cellH / 2;
      const x0 = Math.max(0, Math.floor(f.lens[0] / fw));
      const y0 = Math.max(0, Math.floor(f.lens[1] / fh));
      const x1 = Math.min(fcols, Math.ceil(f.lens[2] / fw));
      const y1 = Math.min(frows, Math.ceil(f.lens[3] / fh));
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
    }
    gl.uniform2f(cell.u.uCell, cw, ch);
    gl.uniform1f(cell.u.uSeed, fine ? 91.7 : 13.1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (fine) gl.disable(gl.SCISSOR_TEST);
  };

  const render = (f: FrameIn, look: Look, vehicleTris: Float32Array, vehicleCount: number) => {
    if (!size || !atlasReady) return false;
    const s = size;

    // 1. Scene.
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
    gl.viewport(0, 0, sw, sh);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(scene.program);
    gl.uniformMatrix4fv(scene.u.uVP, false, f.vp);
    gl.uniform3f(scene.u.uEye, f.eye[0], f.eye[1], f.eye[2]);
    gl.uniform4fv(scene.u.uCars, f.cars);
    gl.uniform1i(scene.u.uCarCount, f.carCount);
    gl.bindVertexArray(staticVao);
    gl.drawArrays(gl.TRIANGLES, 0, staticVerts);
    if (vehicleCount > 0) {
      gl.bindVertexArray(dynVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, vehicleTris, 0, Math.min(vehicleCount, dynCapacity));
      gl.drawArrays(gl.TRIANGLES, 0, Math.min(vehicleCount, dynCapacity) / VERT_FLOATS);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.generateMipmap(gl.TEXTURE_2D);

    // 2. Cells, coarse everywhere and fine under the lens.
    gl.bindVertexArray(fullVao);
    gl.useProgram(cell.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.uniform1i(cell.u.uScene, 0);
    gl.uniform2f(cell.u.uCss, s.cssW, s.cssH);
    gl.uniform1f(cell.u.uSceneScale, s.sceneScale);
    gl.uniform4fv(cell.u.uLights, f.lights);
    gl.uniform1i(cell.u.uLightCount, f.lightCount);
    gl.uniform4fv(cell.u.uRects, look.rects);
    gl.uniform1i(cell.u.uRectCount, look.rectCount);
    gl.uniform4f(cell.u.uFade, look.fade[0], look.fade[1], look.fade[2], look.fade[3]);
    gl.uniform2f(cell.u.uClear, look.clear[0], look.clear[1]);
    runCells(f, false);
    if (f.lens[2] > f.lens[0]) runCells(f, true);

    // 3. Glyphs.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, s.devW, s.devH);
    gl.useProgram(glyph.program);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, overlayTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RED, gl.UNSIGNED_BYTE, f.overlay);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, coarseTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, fineTex);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, atlasC);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, atlasF);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(glyph.u.uCoarse, 0);
    gl.uniform1i(glyph.u.uFine, 1);
    gl.uniform1i(glyph.u.uOverlay, 2);
    gl.uniform1i(glyph.u.uAtlasC, 3);
    gl.uniform1i(glyph.u.uAtlasF, 4);
    gl.uniform2i(glyph.u.uCellC, s.cellW, s.cellH);
    gl.uniform2i(glyph.u.uCellF, s.cellW / 2, s.cellH / 2);
    gl.uniform2f(glyph.u.uRes, s.devW, s.devH);
    gl.uniform4f(glyph.u.uLens, f.lens[0], f.lens[1], f.lens[2], f.lens[3]);
    gl.uniform1f(glyph.u.uDpr, s.dpr);
    gl.uniform3f(glyph.u.uInk, look.ink[0], look.ink[1], look.ink[2]);
    gl.uniform3f(glyph.u.uBg, look.bg[0], look.bg[1], look.bg[2]);
    gl.uniform3f(glyph.u.uAccent, look.accent[0], look.accent[1], look.accent[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  };

  const dispose = () => {
    gl.deleteProgram(scene.program);
    gl.deleteProgram(cell.program);
    gl.deleteProgram(glyph.program);
    for (const b of [fullBuf, staticBuf, dynBuf]) gl.deleteBuffer(b);
    for (const v of [fullVao, staticVao, dynVao]) gl.deleteVertexArray(v);
    for (const t of [sceneTex, coarseTex, fineTex, overlayTex, atlasC, atlasF]) gl.deleteTexture(t);
    for (const fb of [sceneFbo, coarseFbo, fineFbo]) gl.deleteFramebuffer(fb);
    gl.deleteRenderbuffer(depth);
  };

  return { resize, setAtlas, render, dispose };
}
