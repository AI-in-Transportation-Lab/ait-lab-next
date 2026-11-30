/*
 * WebGL2 for the space-time hero. The trajectory history lives in one RGBA32F texture: one row per sample
 * time (a ring), one column per vehicle slot, each texel (position m, speed m/s, seed, lane). One instanced
 * draw turns every (sample, slot) pair into a thin quad from the older sample to the newer one, so the
 * whole chart is a single draw call and each frame uploads only the newest row.
 */

export const MAX_KEEP = 8;

export const LINE_VS = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

uniform sampler2D uTex;
uniform int uSlots;      // slots drawn (columns used)
uniform int uRows;       // rows in the ring
uniform int uHead;       // the live row
uniform float uSim;      // simulated time now (s)
uniform float uLast;     // time of the newest committed row (s)
uniform float uDelta;    // seconds between committed rows
uniform float uNowX;     // css px of "now"
uniform float uPxS;      // css px per simulated second
uniform float uPxM;      // css px per metre
uniform float uY0;       // css px of position 0
uniform vec2 uSize;      // canvas css px
uniform float uWidth;    // line width, css px
uniform float uDpr;
uniform int uHi;         // highlighted slot, or -1
uniform float uHiSeed;

out vec2 vPos;           // css px
out float vAcross;       // signed distance from the centre line, device px
out float vHalf;         // half width, device px
out float vSpeed;
out float vSeed;
out float vDepth;        // metres below position 0 (0 above)
out float vHi;

vec4 fetchRow(int row, int slot) { return texelFetch(uTex, ivec2(slot, row), 0); }

void main() {
  int id = gl_InstanceID;
  int k = id / uSlots;
  int slot = id - k * uSlots;
  int newer = (uHead - k + uRows * 4) % uRows;
  int older = (newer - 1 + uRows) % uRows;
  vec4 b = fetchRow(newer, slot);
  vec4 a = fetchRow(older, slot);
  float tb = k == 0 ? uSim : uLast - float(k - 1) * uDelta;
  float ta = uLast - float(k) * uDelta;

  // Empty slot, a slot handed to a new vehicle between the two samples, or a different vehicle.
  bool dead = a.x < -1e8 || b.x < -1e8 || b.x < a.x - 0.5 || abs(a.z - b.z) > 1e-6;
  vec2 pa = vec2(uNowX - (uSim - ta) * uPxS, uY0 - a.x * uPxM);
  vec2 pb = vec2(uNowX - (uSim - tb) * uPxS, uY0 - b.x * uPxM);
  if (dead || pb.x < -4.0 || tb - ta < 1e-4) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  bool hi = slot == uHi && abs(b.z - uHiSeed) < 1e-6;
  float w = hi ? uWidth * 1.9 : uWidth;
  float half_ = 0.5 * w + 0.75 / uDpr;    // css px, with room for the soft edge
  vec2 d = pb - pa;
  float len = max(length(d), 1e-4);
  vec2 t = d / len;
  vec2 n = vec2(-t.y, t.x);

  // Two triangles: (0,-1) (1,-1) (0,1) and (0,1) (1,-1) (1,1), as (along, side).
  int v = gl_VertexID;
  float along = (v == 1 || v == 4 || v == 5) ? 1.0 : 0.0;
  float side = (v == 0 || v == 1 || v == 4) ? -1.0 : 1.0;
  // A tiny overlap along the line closes hairline gaps at bends.
  vec2 p = mix(pa, pb, along) + t * (along * 2.0 - 1.0) * 0.25 + n * side * half_;

  vPos = p;
  vAcross = side * half_ * uDpr;
  vHalf = 0.5 * w * uDpr;
  vSpeed = mix(a.y, b.y, along);
  vSeed = b.z;
  vDepth = max(0.0, -mix(a.x, b.x, along));
  vHi = hi ? 1.0 : 0.0;
  vec2 clip = p / uSize * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}
`;

export const LINE_FS = /* glsl */ `#version 300 es
precision highp float;

uniform vec3 uInk;
uniform vec3 uAccent;
uniform float uAlpha;
uniform vec4 uKeep[${MAX_KEEP}];
uniform float uFeather;
uniform float uKeepFloor;
uniform vec2 uFadeX;     // older history fades out from x = .y down to .x
uniform vec2 uTop;       // lines fade in from y = .x to .y (under the nav)
uniform float uRunout;   // metres of approach drawn below position 0
uniform float uReveal;   // css px: nothing right of this yet (the intro writes the chart)
uniform float uHiOn;

in vec2 vPos;
in float vAcross;
in float vHalf;
in float vSpeed;
in float vSeed;
in float vDepth;
in float vHi;
out vec4 outColor;

void main() {
  float cover = clamp(vHalf + 0.5 - abs(vAcross), 0.0, 1.0);
  if (vPos.x > uReveal) discard;

  // Slow is yellow: full paint at walking pace, ink from about 30 mph up.
  float slow = 1.0 - smoothstep(3.0, 11.0, vSpeed);
  vec3 col = mix(uInk, uAccent, slow);
  float a = uAlpha * mix(0.62, 1.0, slow);

  // Older history fades to the left, the top fades under the nav.
  a *= smoothstep(uFadeX.x, uFadeX.y, vPos.x);
  a *= smoothstep(uTop.x, uTop.y, vPos.y);

  // The approach: each line ends at its own depth, all of them by the run-out's floor.
  float d = vDepth / uRunout;
  a *= 1.0 - smoothstep(vSeed * 0.85, vSeed * 0.85 + 0.18, d);
  a *= 1.0 - smoothstep(0.35, 1.0, d);

  // Quiet behind the words and labels.
  float k = 1.0;
  for (int i = 0; i < ${MAX_KEEP}; i++) {
    vec4 r = uKeep[i];
    vec2 q = max(r.xy - vPos, vPos - r.zw);
    float sd = max(q.x, q.y);
    k = min(k, clamp(sd / uFeather, 0.0, 1.0));
  }
  a *= mix(uKeepFloor, 1.0, k);

  if (vHi > 0.5) {
    a = max(a, 0.95 * smoothstep(uFadeX.x, uFadeX.y, vPos.x) * mix(uKeepFloor * 2.0, 1.0, k));
  } else if (uHiOn > 0.5) {
    a *= 0.8;
  }

  a *= cover;
  if (a < 0.002) discard;
  outColor = vec4(col * a, a);
}
`;

export function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) throw new Error("createShader failed");
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(log ?? "shader compile failed");
  }
  return s;
}

export function program(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram();
  if (!p) throw new Error("createProgram failed");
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
    throw new Error(log ?? "program link failed");
  }
  return p;
}
