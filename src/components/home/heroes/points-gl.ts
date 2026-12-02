/*
 * WebGL2 parts of the points hero: shaders, program setup and a few mat4 helpers. The simulation runs on
 * the GPU with transform feedback: every point keeps a screen-space offset and velocity (vec4) in one of
 * two buffers, and each frame a vertex pass reads one buffer and writes the other (ping-pong). Nothing is
 * read back to the CPU.
 */

export const MAX_RIPPLES = 4;

/** Shared by both passes: projection, the assembly from scatter, and a cheap hash. */
const COMMON = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 aInfo;
layout(location = 2) in vec4 aState;

uniform mat4 uMVP;
uniform float uZoom;
uniform vec2 uShift;
uniform vec2 uSize;
uniform float uIntro;
uniform float uTime;
uniform vec3 uPointer;
uniform vec4 uRipples[${MAX_RIPPLES}];

float hash(float n) { return fract(sin(n) * 43758.5453123); }

vec4 project(vec3 p) {
  vec4 c = uMVP * vec4(p, 1.0);
  c.xy = c.xy * uZoom + uShift * c.w;
  return c;
}

vec2 toPx(vec4 c) {
  vec2 n = c.xy / c.w;
  return vec2((n.x * 0.5 + 0.5) * uSize.x, (0.5 - n.y * 0.5) * uSize.y);
}

/* Each point falls into place from a loose scatter above its spot, the core first, then outward. */
vec3 assemble(vec3 p, float seed, out float k) {
  float delay = 0.04 + 0.42 * clamp(length(p.xy) / 1.8, 0.0, 1.0) + seed * 0.22;
  float t = clamp((uIntro - delay) / 0.95, 0.0, 1.0);
  k = 1.0 - pow(1.0 - t, 4.0);
  vec3 scatter = vec3(hash(seed * 91.7 + 1.3) - 0.5, hash(seed * 37.3 + 4.1) - 0.5, hash(seed * 13.1 + 7.7) * 0.8 + 0.2);
  return p + scatter * vec3(0.36, 0.36, 0.42) * (1.0 - k);
}
`;

/** Update pass: damped springs pulling each offset home, plus the pointer's hole and the click ripples. */
export const UPDATE_VS =
  COMMON +
  /* glsl */ `
uniform float uDt;
uniform float uHole;
out vec4 vState;

const float K = 105.0;     // spring stiffness: about 1.6 Hz
const float C = 6.2;       // damping: under-damped, so a released hole wobbles as it heals
const float PUSH = 1700.0;

void main() {
  vec4 c = project(aPos);
  vec2 off = aState.xy;
  vec2 vel = aState.zw;
  if (c.w <= 0.0) { vState = vec4(0.0); return; }
  vec2 p = toPx(c) + off;
  vec2 f = -K * off - C * vel;

  vec2 d = p - uPointer.xy;
  float dist = length(d);
  if (uPointer.z > 0.001 && dist < uHole) {
    vec2 dir = dist > 0.001 ? d / dist : vec2(hash(aInfo.z * 17.0) - 0.5, 0.5);
    float h = 1.0 - dist / uHole;
    f += dir * uHole * h * h * PUSH * uPointer.z;
  }

  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    vec4 r = uRipples[i];
    float age = uTime - r.z;
    if (r.w <= 0.0 || age < 0.0 || age > 2.6) continue;
    vec2 e = p - r.xy;
    float re = length(e);
    float x = (re - age * 620.0) / 34.0;
    f += (re > 0.001 ? e / re : vec2(0.0)) * exp(-x * x) * 2600.0 * r.w * exp(-age * 1.5);
  }

  vel += f * uDt;
  off += vel * uDt;
  vState = vec4(off, vel);
}
`;

export const UPDATE_FS = /* glsl */ `#version 300 es
precision mediump float;
out vec4 o;
void main() { o = vec4(0.0); }
`;

/** Draw pass: place, size and color each point. */
export const DRAW_VS =
  COMMON +
  /* glsl */ `
uniform float uDpr;
uniform float uDepthRef;
uniform vec3 uInk;
uniform vec3 uAccent;
uniform float uAlpha;
uniform vec4 uKeep;
uniform float uFeather;
uniform float uLight;
uniform vec2 uFade;
uniform vec2 uFar;
out vec4 vColor;

void main() {
  float kind = aInfo.x;
  float s = aInfo.y;
  float seed = aInfo.z;
  float w = aInfo.w;

  float k;
  vec3 p = assemble(aPos, seed, k);
  vec4 c = project(p);
  if (c.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vColor = vec4(0.0); return; }
  vec2 px = toPx(c) + aState.xy * k;
  gl_Position = vec4((px.x / uSize.x * 2.0 - 1.0) * c.w, (1.0 - px.y / uSize.y * 2.0) * c.w, 0.0, c.w);

  float a;
  float size;
  if (kind < 0.5) { a = 0.3; size = 1.0; }                     // ground
  else if (kind < 1.5) { a = 0.95 * w; size = 1.25; }          // solid line
  else if (kind < 2.5) { a = 0.75 * w; size = 1.25; }           // lane dash
  else if (kind < 3.5) { a = 0.42 * w; size = 1.0; }            // pavement
  else if (kind < 4.5) {                                        // traffic: lit where a car is
    float speed = w;
    float u = (s - speed * uTime) / 0.16 + seed * 31.0;
    float id = floor(u);
    float f = fract(u);
    float len = 0.11 + 0.06 * hash(id + seed * 7.0);
    float car = step(0.42, hash(id * 1.7 + seed * 13.0)) * step(f, len);
    a = car * 0.95;
    size = 1.6;
  }
  else if (kind < 5.5) { a = 0.55 * w; size = 1.0; }           // piers, building corners
  else { a = 0.6 * w; size = 1.0; }                            // roofs

  // A slow shimmer, different for every point.
  a *= 0.84 + 0.16 * sin(uTime * (0.5 + seed * 1.3) + seed * 61.0);

  // Far points and the run-out below the fold thin out: each point drops out at its own threshold, so the
  // field loses density into the page color instead of stopping at an edge or fading as a wash.
  float depth = uDepthRef / c.w;
  // The island thins out to the sides and beyond the interchange too, but not on the near side, where the
  // freeway keeps running toward the viewer and off the bottom of the hero.
  float reach = smoothstep(1.35, 2.45, length(vec2(aPos.x, max(aPos.y, 0.0))));
  float thin = max(max(1.0 - smoothstep(uFar.x, uFar.y, depth), reach), smoothstep(uFade.x, uFade.y, px.y));
  // Lane points share their lane's seed, so they draw their threshold from their place along the lane.
  float gate = kind > 3.5 && kind < 4.5 ? hash(s * 173.1 + seed * 53.7) : hash(seed * 53.7 + 2.9);
  if (gate < thin) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vColor = vec4(0.0); return; }
  a *= 1.0 - thin * 0.55;

  // Relight: points near the pointer, points still displaced, and the ripple front turn to the accent.
  float lit = uPointer.z * pow(clamp(1.0 - length(px - uPointer.xy) / 190.0, 0.0, 1.0), 2.0) * 0.9;
  float disp = smoothstep(3.0, 30.0, length(aState.xy)) * 0.55;
  float rip = 0.0;
  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    vec4 r = uRipples[i];
    float age = uTime - r.z;
    if (r.w <= 0.0 || age < 0.0 || age > 2.6) continue;
    float x = (length(px - r.xy) - age * 620.0) / 46.0;
    rip = max(rip, exp(-x * x) * exp(-age * 1.1) * r.w);
  }
  float hot = clamp(max(max(lit, disp), rip), 0.0, 1.0);
  float base = kind < 0.5 ? 0.55 : 0.95;
  a = mix(a, max(a, base), hot);

  // Keep the words clear: fade points out over the copy block.
  vec2 q = max(uKeep.xy - px, px - uKeep.zw);
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  a *= smoothstep(0.0, uFeather, sd);

  a *= k * uAlpha;
  size *= clamp(depth, 0.75, 1.45) * (1.0 + hot * 0.35);
  gl_PointSize = max(1.0, floor(size * uDpr + 0.5));
  // Color turns faster than alpha, so a half-lit point reads as accent, not as ink tinted toward it.
  vec3 col = mix(uInk, uAccent, min(1.0, hot * 1.8));
  vColor = vec4(col * a, a);
}
`;

export const DRAW_FS = /* glsl */ `#version 300 es
precision mediump float;
in vec4 vColor;
out vec4 o;
void main() { o = vColor; }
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

export function program(gl: WebGL2RenderingContext, vs: string, fs: string, varyings?: string[]) {
  const p = gl.createProgram();
  if (!p) throw new Error("program");
  const v = compile(gl, gl.VERTEX_SHADER, vs);
  const f = compile(gl, gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  if (varyings) gl.transformFeedbackVaryings(p, varyings, gl.SEPARATE_ATTRIBS);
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

/** Camera at `eye` looking at the origin with z up. */
export function lookAtOrigin(out: Float32Array, ex: number, ey: number, ez: number) {
  let zx = ex;
  let zy = ey;
  let zz = ez;
  let l = Math.hypot(zx, zy, zz);
  zx /= l;
  zy /= l;
  zz /= l;
  // x = up(0,0,1) cross z
  let xx = -zy;
  let xy = zx;
  const xz = 0;
  l = Math.hypot(xx, xy) || 1;
  xx /= l;
  xy /= l;
  // y = z cross x
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  out[0] = xx;
  out[1] = yx;
  out[2] = zx;
  out[3] = 0;
  out[4] = xy;
  out[5] = yy;
  out[6] = zy;
  out[7] = 0;
  out[8] = xz;
  out[9] = yz;
  out[10] = zz;
  out[11] = 0;
  out[12] = -(xx * ex + xy * ey + xz * ez);
  out[13] = -(yx * ex + yy * ey + yz * ez);
  out[14] = -(zx * ex + zy * ey + zz * ez);
  out[15] = 1;
  return out;
}

/** Rotation about z. */
export function rotateZ(out: Float32Array, a: number) {
  out.fill(0);
  const c = Math.cos(a);
  const s = Math.sin(a);
  out[0] = c;
  out[1] = s;
  out[4] = -s;
  out[5] = c;
  out[10] = 1;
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

/** Projects a world point with `m`, writing clip x, y and w into `out`. */
export function projectPoint(out: Float32Array, m: Float32Array, x: number, y: number, z: number) {
  out[0] = m[0] * x + m[4] * y + m[8] * z + m[12];
  out[1] = m[1] * x + m[5] * y + m[9] * z + m[13];
  out[2] = m[3] * x + m[7] * y + m[11] * z + m[15];
  return out;
}
