/*
 * WebGL2 parts of the terrain hero: shaders, program setup and a few mat4 helpers.
 *
 * Two draws share one heightfield texture. The surface is a grid mesh whose vertices are lifted by the
 * height (vertex displacement); its fragment shader draws only contour lines, from fract(height * levels)
 * with fwidth antialiasing, every fifth line heavier. The roads are instanced screen-space ribbons, one
 * quad per segment, lifted onto the same surface, so they stay hairline-crisp at any tilt. The surface
 * writes depth, so ridges hide the roads and contours behind them, like a hidden-line plot.
 */

export const MAX_RIPPLES = 4;
export const MAX_RECTS = 14;
/** Contour levels over the height range 0 to 1. */
export const LEVELS = 30;

const COMMON = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uH;
uniform float uHalf;
uniform vec4 uRip[${MAX_RIPPLES}];   // world x, y, start time, strength
uniform float uTime;
uniform mat4 uMVP;
uniform vec2 uShift;
uniform float uAmp;                  // world units of lift at height 1

float hLin(vec2 w) { return texture(uH, w / (2.0 * uHalf) + 0.5).r; }

// A click drops a bump that runs outward as a ring and settles.
float ripple(vec2 w) {
  float s = 0.0;
  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    vec4 r = uRip[i];
    float age = uTime - r.z;
    if (r.w <= 0.0 || age < 0.0 || age > 5.0) continue;
    float d = length(w - r.xy);
    float x = d - age * 0.42;
    float crest = exp(-x * x / 0.0045);
    float trough = exp(-(x + 0.11) * (x + 0.11) / 0.006);
    s += r.w * exp(-age * 0.85) * (crest - 0.45 * trough) * smoothstep(0.0, 0.15, age + 0.05);
  }
  return s * 0.14;
}

vec4 place(vec2 w, float h, float lift) {
  vec4 c = uMVP * vec4(w, h * uAmp + lift, 1.0);
  c.xy += uShift * c.w;
  return c;
}
`;

/** Fragment-side masks shared by the contours and the roads. */
const MASK = /* glsl */ `
uniform vec2 uSize;        // css px
uniform float uDpr;
uniform vec4 uRects[${MAX_RECTS}];
uniform int uRectCount;
uniform vec2 uClear;       // no ink within x css px of the words, full ink past y
uniform vec4 uFade;        // thin-out 0..1, bottom band 0..1, overall alpha, intro 0..1
uniform vec2 uFog;         // view depth where the far ground starts to fade, and is gone
uniform vec3 uPointer;     // css x, y, presence

vec2 cssPos() { return vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr; }

float hash1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

float mask(vec2 css, vec2 w, float depth) {
  float d = 1e5;
  for (int i = 0; i < ${MAX_RECTS}; i++) {
    if (i >= uRectCount) break;
    vec4 r = uRects[i];
    vec2 q = max(max(r.xy - css, css - r.zw), 0.0);
    d = min(d, length(q));
  }
  float a = smoothstep(uClear.x, uClear.y, d);
  // Under the bar at the top, the ground thins out.
  a *= smoothstep(24.0, 110.0, css.y);
  // The bottom of the frame dissolves as the hero hands over to the page.
  a *= 1.0 - uFade.y * smoothstep(uSize.y * 0.5, uSize.y * 0.985, css.y);
  // Far ground and the world's edge fade out rather than end.
  a *= 1.0 - smoothstep(uFog.x, uFog.y, depth);
  a *= 1.0 - smoothstep(uHalf * 0.62, uHalf * 0.93, length(w * vec2(0.92, 1.0)));
  return a * uFade.z;
}
`;

export const SURFACE_VS =
  COMMON +
  /* glsl */ `
layout(location = 0) in vec2 aPos;
out vec2 vW;
out float vDepth;
void main() {
  float h = hLin(aPos) + ripple(aPos);
  vec4 c = place(aPos, h, 0.0);
  gl_Position = c;
  vW = aPos;
  vDepth = c.w;
}
`;

export const SURFACE_FS =
  COMMON +
  MASK +
  /* glsl */ `
in vec2 vW;
in float vDepth;
uniform vec3 uInk;
uniform vec3 uAccent;
uniform vec2 uProbe;       // level index under the pointer, strength
uniform float uLevels;
out vec4 o;

// Cubic B-spline sampling from four bilinear taps: contours of a bilinear field kink at every texel.
vec4 bspline(float v) {
  vec4 n = vec4(1.0, 2.0, 3.0, 4.0) - v;
  vec4 s = n * n * n;
  float x = s.x;
  float y = s.y - 4.0 * s.x;
  float z = s.z - 4.0 * s.y + 6.0 * s.x;
  return vec4(x, y, z, 6.0 - x - y - z) / 6.0;
}
float hSmooth(vec2 w) {
  vec2 res = vec2(textureSize(uH, 0));
  vec2 uv = (w / (2.0 * uHalf) + 0.5) * res - 0.5;
  vec2 f = fract(uv);
  uv -= f;
  vec4 xc = bspline(f.x);
  vec4 yc = bspline(f.y);
  vec4 c = uv.xxyy + vec2(-0.5, 1.5).xyxy;
  vec4 s = vec4(xc.xz + xc.yw, yc.xz + yc.yw);
  vec4 off = (c + vec4(xc.yw, yc.yw) / s) / res.xxyy;
  float s0 = texture(uH, off.xz).r;
  float s1 = texture(uH, off.yz).r;
  float s2 = texture(uH, off.xw).r;
  float s3 = texture(uH, off.yw).r;
  float sx = s.x / (s.x + s.y);
  float sy = s.z / (s.z + s.w);
  return mix(mix(s3, s2, sx), mix(s1, s0, sx), sy);
}

void main() {
  vec2 css = cssPos();
  float m = mask(css, vW, vDepth);
  if (m <= 0.002) { o = vec4(0.0); return; }

  float h = hSmooth(vW) + ripple(vW);
  float v = h * uLevels;
  float fw = max(fwidth(v), 1e-5);
  float lvl = floor(v + 0.5);
  if (lvl < 0.5) { o = vec4(0.0); return; }
  bool major = mod(lvl, 5.0) < 0.5;
  float dist = abs(v - lvl) / fw;                     // device px from the line's centre
  float width = (major ? 1.15 : 0.62) * uDpr;
  float cov = clamp(width * 0.5 + 0.5 - dist, 0.0, 1.0);
  if (cov <= 0.0) { o = vec4(0.0); return; }

  // Where lines crowd (steep flanks seen edge-on), the minor ones step back so they do not merge to a fill.
  float gap = 1.0 / (fw * uDpr);                     // css px between neighbouring levels
  float crowd = smoothstep(2.2, 6.0, gap);
  float a = major ? 0.5 * mix(0.6, 1.0, crowd) : 0.24 * crowd;
  // Low ground is quieter than the peaks.
  a *= mix(0.6, 1.0, smoothstep(0.05, 0.45, h));

  // Intro: the rings appear from the peaks down.
  a *= clamp((lvl / uLevels - (1.0 - uFade.w * 1.2)) * 6.0, 0.0, 1.0);
  // Thin out: each level drops at its own moment, the minor ones first.
  float gate = major ? 0.35 + 0.65 * hash1(lvl) : 0.6 * hash1(lvl + 17.0);
  a *= 1.0 - smoothstep(gate - 0.08, gate + 0.08, uFade.x);

  // The probe: contours near the pointer brighten, and the level under it lights up across the map.
  float near = uPointer.z * (1.0 - smoothstep(50.0, 230.0, length(css - uPointer.xy)));
  float probe = uProbe.y * (1.0 - step(0.5, abs(lvl - uProbe.x)));
  a = mix(a, max(a, major ? 0.95 : 0.6), near);
  a = mix(a, max(a, 0.95), probe);
  vec3 col = mix(uInk, uAccent, probe);

  a *= m * cov;
  o = vec4(col * a, a);
}
`;

export const ROAD_VS =
  COMMON +
  /* glsl */ `
layout(location = 0) in vec2 aCorner;   // along 0..1, side -1..1
layout(location = 1) in vec4 aSeg;      // ax, ay, bx, by
layout(location = 2) in vec2 aMeta;     // kind, alpha
uniform vec2 uSize;
uniform float uDpr;
uniform float uLift;
out float vSide;
out float vHalf;
out float vAlpha;
out float vKind;
out vec2 vW;
out float vDepth;

void main() {
  float kind = aMeta.x;
  // Width in css px, and strength, per kind.
  float w; float a;
  if (kind < 0.5) { w = 0.6; a = 0.46; }          // local street
  else if (kind < 1.5) { w = 1.0; a = 0.78; }     // arterial
  else if (kind < 2.5) { w = 1.05; a = 0.95; }    // freeway
  else if (kind < 3.5) { w = 0.85; a = 0.8; }     // ramp
  else if (kind < 4.5) { w = 0.9; a = 0.66; }     // rural highway
  else if (kind < 5.5) { w = 0.6; a = 0.26; }     // farm road
  else if (kind < 6.5) { w = 0.6; a = 0.34; }     // river bank
  else { w = 0.75; a = 0.55; }                    // rail
  vec2 A = aSeg.xy;
  vec2 B = aSeg.zw;
  vec4 ca = place(A, hLin(A) + ripple(A), uLift);
  vec4 cb = place(B, hLin(B) + ripple(B), uLift);
  vec2 pa = ca.xy / ca.w * 0.5 * uSize;
  vec2 pb = cb.xy / cb.w * 0.5 * uSize;
  vec2 d = pb - pa;
  float len = length(d);
  vec2 dir = len > 1e-4 ? d / len : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  float half_ = w * 0.5 + 1.0 / uDpr;
  vec4 c = mix(ca, cb, aCorner.x);
  vec2 off = nrm * aCorner.y * half_ + dir * (aCorner.x * 2.0 - 1.0) * 0.5 / uDpr;
  c.xy += off / (0.5 * uSize) * c.w;
  gl_Position = c;
  vSide = aCorner.y * half_;
  vHalf = w * 0.5;
  vAlpha = a * aMeta.y;
  vKind = kind;
  vW = mix(A, B, aCorner.x);
  vDepth = c.w;
}
`;

export const ROAD_FS =
  COMMON +
  MASK +
  /* glsl */ `
in float vSide;
in float vHalf;
in float vAlpha;
in float vKind;
in vec2 vW;
in float vDepth;
uniform vec3 uInk;
uniform vec3 uAccent;
out vec4 o;
void main() {
  vec2 css = cssPos();
  float cov = clamp((vHalf - abs(vSide)) * uDpr + 0.5, 0.0, 1.0);
  float m = mask(css, vW, vDepth);
  // Roads thin out a little later than the contours, and fade with the intro.
  float a = vAlpha * cov * m * (1.0 - smoothstep(0.55, 0.95, uFade.x)) * smoothstep(0.1, 0.6, uFade.w);
  float near = uPointer.z * (1.0 - smoothstep(40.0, 200.0, length(css - uPointer.xy)));
  a = mix(a, min(1.0, a * 1.5), near);
  bool yellow = vKind > 1.5 && vKind < 3.5;
  vec3 col = yellow ? uAccent : uInk;
  o = vec4(col * a, a);
}
`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type);
  if (!sh) throw new Error("shader");
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`shader compile: ${log}`);
  }
  return sh;
}

export function program(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram();
  if (!p) throw new Error("program");
  const v = compile(gl, gl.VERTEX_SHADER, vs);
  const f = compile(gl, gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  gl.deleteShader(v);
  gl.deleteShader(f);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p);
    gl.deleteProgram(p);
    throw new Error(`program link: ${log}`);
  }
  return p;
}

/* Column-major mat4 helpers that write into a given array, so the frame loop allocates nothing. */

export function perspective(out: Float32Array, fovy: number, aspect: number, near: number, far: number) {
  const f = 1 / Math.tan(fovy / 2);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
  return out;
}

/**
 * A camera orbiting `target` (on the ground, z up): `tilt` 0 looks straight down, larger tilts lean
 * back toward the horizon; `yaw` turns the view about z. Written out so plan view has no singularity.
 */
export function orbit(out: Float32Array, tx: number, ty: number, dist: number, tilt: number, yaw: number) {
  // Forward on the ground, and the camera's up, right and back axes.
  const fx = -Math.sin(yaw);
  const fy = Math.cos(yaw);
  const st = Math.sin(tilt);
  const ct = Math.cos(tilt);
  const ex = tx - fx * dist * st;
  const ey = ty - fy * dist * st;
  const ez = dist * ct;
  // back = -viewDir = (-st f, ct); up = (ct f, st); right = up x back
  const bx = -st * fx;
  const by = -st * fy;
  const bz = ct;
  const ux = ct * fx;
  const uy = ct * fy;
  const uz = st;
  const rx = uy * bz - uz * by;
  const ry = uz * bx - ux * bz;
  const rz = ux * by - uy * bx;
  out[0] = rx;
  out[1] = ux;
  out[2] = bx;
  out[3] = 0;
  out[4] = ry;
  out[5] = uy;
  out[6] = by;
  out[7] = 0;
  out[8] = rz;
  out[9] = uz;
  out[10] = bz;
  out[11] = 0;
  out[12] = -(rx * ex + ry * ey + rz * ez);
  out[13] = -(ux * ex + uy * ey + uz * ez);
  out[14] = -(bx * ex + by * ey + bz * ez);
  out[15] = 1;
  return out;
}

export function multiply(out: Float32Array, a: Float32Array, b: Float32Array) {
  for (let i = 0; i < 4; i++) {
    const b0 = b[i * 4];
    const b1 = b[i * 4 + 1];
    const b2 = b[i * 4 + 2];
    const b3 = b[i * 4 + 3];
    out[i * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[i * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[i * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[i * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

/** General 4x4 inverse. Returns false when singular. */
export function invert(out: Float32Array, m: Float32Array) {
  const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m;
  const b00 = a00 * a11 - a01 * a10;
  const b01 = a00 * a12 - a02 * a10;
  const b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11;
  const b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30;
  const b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31;
  const b10 = a21 * a33 - a23 * a31;
  const b11 = a22 * a33 - a23 * a32;
  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (!det) return false;
  det = 1 / det;
  out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
  out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
  out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
  out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
  out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
  out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
  out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
  out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
  out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
  out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
  out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
  out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
  out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return true;
}

/** Applies `m` to (x, y, z, 1), writing clip x, y, z, w into `out`. */
export function transform(out: Float32Array, m: Float32Array, x: number, y: number, z: number) {
  out[0] = m[0] * x + m[4] * y + m[8] * z + m[12];
  out[1] = m[1] * x + m[5] * y + m[9] * z + m[13];
  out[2] = m[2] * x + m[6] * y + m[10] * z + m[14];
  out[3] = m[3] * x + m[7] * y + m[11] * z + m[15];
  return out;
}
