/*
 * WebGL2 parts of the thrusts stage: one draw pass over a point cloud that holds four forms at once. The
 * vertex shader picks the two forms either side of the scroll position and moves each point from one to
 * the other on its own schedule, carrying it across the screen to the other side of the words and lifting
 * it a little on the way, so the cloud reads as a volume in motion rather than a
 * crossfade. Everything is driven by uniforms; nothing loops on a clock.
 */

export const VS = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec3 aA;
layout(location = 1) in vec3 aB;
layout(location = 2) in vec3 aC;
layout(location = 3) in vec3 aD;
layout(location = 4) in vec4 aW;
layout(location = 5) in vec4 aR;
layout(location = 6) in float aSeed;

uniform mat4 uMVP;
uniform vec4 uFit;        // zoom from, zoom to, depth reference from, depth reference to
uniform vec4 uShift;      // NDC shift of the "from" form (xy) and the "to" form (zw)
uniform vec2 uSize;
uniform int uFrom;
uniform float uT;
uniform float uDir;       // +1 when the cloud travels to the right, -1 to the left
uniform vec2 uLocal;      // how far the reader is through the "from" and "to" forms, 0 to 1
uniform vec3 uPointer;    // px, px, presence
uniform vec3 uInk;
uniform vec3 uAccent;
uniform float uDpr;
uniform vec4 uKeepA;      // px rect kept clear for the words of the "from" thrust
uniform vec4 uKeepB;      // and of the "to" thrust
uniform float uFeather;
uniform vec4 uFade;       // top fade from, to; bottom fade from, to (px)
uniform float uAlpha;
uniform float uPx;        // base point size, css px

out vec4 vColor;

float hash(float n) { return fract(sin(n) * 43758.5453123); }

vec3 pick(int k) { return k == 0 ? aA : k == 1 ? aB : k == 2 ? aC : aD; }
float lane(vec4 v, int k) { return k == 0 ? v.x : k == 1 ? v.y : k == 2 ? v.z : v.w; }
bool is(float role, float r) { return abs(role - r) < 0.5; }

/* Roles: 0 plain, 1 key, 2 recedes, 3 swept by a scan front, 4 a data layer that settles onto the ground,
   5 turns to paint late (the chosen site), 6 appears late in paint (the treatment). */
float settled(float local) { return smoothstep(0.24, 0.42, local); }

vec3 place(vec3 p, float role, float local) {
  if (is(role, 4.0)) p.z = mix(p.z, 0.012, settled(local));
  return p;
}

/* Brightness of a point in one form, after its role has played out for how long the reader stayed. */
float shade(float w, float role, vec3 p, float local) {
  if (is(role, 2.0)) return w * mix(1.0, 0.16, smoothstep(0.35, 0.85, local));
  if (is(role, 3.0)) {
    // A scan front sweeping outward: inside it the returns are whole, beyond it they are faint.
    float r = length(p.xy) + p.z * 0.6;
    float front = mix(0.25, 2.3, smoothstep(0.0, 0.85, local));
    float inside = 1.0 - smoothstep(front - 0.08, front + 0.08, r);
    float edge = exp(-pow((r - front) / 0.06, 2.0));
    return w * (0.32 + 0.68 * inside) + edge * 0.55;
  }
  if (is(role, 4.0)) return w * mix(1.0, 0.5, settled(local));
  if (is(role, 6.0)) return w * smoothstep(0.44, 0.53, local);
  return w;
}

float keyness(float role, float local) {
  if (is(role, 1.0) || is(role, 6.0)) return 1.0;
  if (is(role, 5.0)) return smoothstep(0.4, 0.5, local);
  return 0.0;
}

float keepOut(vec4 k, vec2 px) {
  vec2 q = max(k.xy - px, px - k.zw);
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  return smoothstep(0.0, uFeather, sd);
}

void hide() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vColor = vec4(0.0); }

void main() {
  int to = min(uFrom + 1, 3);
  float ra = lane(aR, uFrom);
  float rb = lane(aR, to);
  vec3 a = place(pick(uFrom), ra, uLocal.x);
  vec3 b = place(pick(to), rb, uLocal.y);

  // Each point leaves on its own schedule, the side facing the destination first, so the cloud streams
  // across the screen to the other side of the words.
  float xn = clamp((a.x + 1.8) / 3.6, 0.0, 1.0);
  float lead = uDir > 0.0 ? 1.0 - xn : xn;
  float delay = lead * 0.42 + aSeed * 0.16;
  float t = clamp((uT - delay) / 0.42, 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  float lift = sin(3.14159 * t);
  // In flight the cloud turns about its vertical axis and rises a little, each point by its own amount.
  vec3 p = mix(a, b, t);
  float turn = lift * (0.55 + 0.5 * (aSeed - 0.5)) * uDir;
  float cs = cos(turn);
  float sn = sin(turn);
  p.xy = mat2(cs, sn, -sn, cs) * p.xy;
  p.z += lift * (0.12 + 0.3 * hash(aSeed * 13.1));

  vec4 c = uMVP * vec4(p, 1.0);
  if (c.w <= 0.05) { hide(); return; }
  float zoom = mix(uFit.x, uFit.y, t);
  c.xy = c.xy * zoom + mix(uShift.xy, uShift.zw, t) * c.w;
  vec2 n = c.xy / c.w;
  vec2 px = vec2((n.x * 0.5 + 0.5) * uSize.x, (0.5 - n.y * 0.5) * uSize.y);

  // The pointer is a probe: it parts the cloud a little and brings the points under it to full strength.
  vec2 d = px - uPointer.xy;
  float dist = length(d);
  float probe = uPointer.z * pow(clamp(1.0 - dist / 150.0, 0.0, 1.0), 2.0);
  px += (dist > 0.001 ? d / dist : vec2(0.0)) * probe * 16.0;

  // Edges of the stage: points drop out one by one, each at its own threshold, so there is no hard edge.
  float thin = max(1.0 - smoothstep(uFade.x, uFade.y, px.y), smoothstep(uFade.z, uFade.w, px.y));
  if (hash(aSeed * 53.7 + 2.9) < thin) { hide(); return; }

  float wa = shade(lane(aW, uFrom), ra, a, uLocal.x);
  float wb = shade(lane(aW, to), rb, b, uLocal.y);
  float w = mix(wa, wb, t);
  // Paint belongs to the key element of a settled form only: it leaves at once and arrives last.
  float key = keyness(ra, uLocal.x) * (1.0 - smoothstep(0.0, 0.25, t)) + keyness(rb, uLocal.y) * smoothstep(0.75, 1.0, t);
  w *= 1.0 - 0.35 * lift;

  w = mix(w, max(w, 0.95), probe);
  float a1 = clamp(w, 0.0, 1.0) * uAlpha * (1.0 - thin * 0.5);
  // Keep the words clear: the words being left while a point is on its way, the words ahead once it lands.
  // In flight a point may cross either block of words, but only faintly.
  float kA = keepOut(uKeepA, px);
  float kB = keepOut(uKeepB, px);
  a1 *= min(mix(kA, kB, t), mix(1.0, 0.12 + 0.88 * kA * kB, lift));
  if (a1 < 0.004) { hide(); return; }

  float depth = clamp(mix(uFit.z, uFit.w, t) / c.w, 0.7, 1.5);
  float size = uPx * depth * (1.0 + key * 0.25 + probe * 0.3);
  gl_PointSize = max(1.0, floor(size * uDpr + 0.5));
  gl_Position = vec4((px.x / uSize.x * 2.0 - 1.0) * c.w, (1.0 - px.y / uSize.y * 2.0) * c.w, 0.0, c.w);
  vec3 col = mix(uInk, uAccent, key);
  vColor = vec4(col * a1, a1);
}
`;

export const FS = /* glsl */ `#version 300 es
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

/** Camera orbiting a point on the z axis at height `tz`: heading `yaw`, elevation `pitch`, distance `dist`. */
export function orbit(out: Float32Array, yaw: number, pitch: number, dist: number, tz: number) {
  const ex = Math.sin(yaw) * Math.cos(pitch) * dist;
  const ey = -Math.cos(yaw) * Math.cos(pitch) * dist;
  const ez = Math.sin(pitch) * dist + tz;
  let zx = ex;
  let zy = ey;
  let zz = ez - tz;
  let l = Math.hypot(zx, zy, zz);
  zx /= l;
  zy /= l;
  zz /= l;
  let xx = -zy;
  let xy = zx;
  l = Math.hypot(xx, xy) || 1;
  xx /= l;
  xy /= l;
  const yx = -zz * xy;
  const yy = zz * xx;
  const yz = zx * xy - zy * xx;
  out[0] = xx;
  out[1] = yx;
  out[2] = zx;
  out[3] = 0;
  out[4] = xy;
  out[5] = yy;
  out[6] = zy;
  out[7] = 0;
  out[8] = 0;
  out[9] = yz;
  out[10] = zz;
  out[11] = 0;
  out[12] = -(xx * ex + xy * ey);
  out[13] = -(yx * ex + yy * ey + yz * ez);
  out[14] = -(zx * ex + zy * ey + zz * ez);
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

/** Reads a CSS color in any syntax by painting one pixel with it. */
export function colorReader() {
  const c = document.createElement("canvas");
  c.width = 1;
  c.height = 1;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  return (value: string, fallback: [number, number, number]): [number, number, number] => {
    if (!ctx || !value) return fallback;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#000";
    ctx.fillStyle = value;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [d[0] / 255, d[1] / 255, d[2] / 255];
  };
}
