/*
 * Shaders and small GL helpers for the windshield hero.
 *
 * Three passes:
 * 1. SCENE: the road beyond the glass, drawn analytically per pixel into a mipmapped texture. A flat ground
 *    plane under a pinhole camera, a two-lane road that bends (centerline offset k * z^2), dashed yellow
 *    centerline, solid edge lines, delineator posts, and vehicles as small light pairs. All colors are
 *    mixes of the theme tokens; lighting and weather only move those mixes and the visible distance.
 * 2. WIPE: a quarter-resolution mask the pointer paints into. It loses a fixed amount per second, so a
 *    wiped patch fills back in over about one second.
 * 3. GLASS: the windshield. Outside its outline the canvas is transparent (the page shows through, so the
 *    cabin is the page). Inside, beads of rain refract the scene (each bead shows a small inverted, wider
 *    view, as a real drop does), running drops slide down and leave clear trails, and the film of rain
 *    softens the view. The wipe mask clears all of it, and its edge bends the view a little.
 */

export const FULLSCREEN_VS = `#version 300 es
void main() {
  // One triangle that covers the viewport.
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export const MAX_CARS = 8;
export const MAX_POSTS = 12;

export const SCENE_FS = `#version 300 es
precision highp float;
uniform vec2 uRes;        // device px of the target
uniform float uDpr;       // device px per CSS px for this target
uniform float uHorizon;   // CSS px from the top
uniform float uCx;
uniform float uF;         // focal length, CSS px
uniform float uCamH;
uniform float uCamU;
uniform float uK;         // road bend
uniform float uTravel;    // metres driven
uniform float uGlassH;
uniform vec3 uW;          // day, dusk, dark weights
uniform float uRain;
uniform float uFog;
uniform float uLight;     // 1 in the light theme
uniform vec3 uBg;
uniform vec3 uSurf;
uniform vec3 uInk;
uniform vec3 uAcc;
uniform vec3 uHead;
uniform vec4 uCars[${MAX_CARS}];  // lateral offset in lane, z, kind (0 oncoming, 1 ahead), on
out vec4 o;

vec3 T(float t) { return mix(uBg, uInk, t); }

// Box-filtered coverage of the band [-w, w] by a pixel footprint fw centred at d.
float band(float d, float w, float fw) {
  fw = max(fw, 1e-4);
  return clamp((min(d + 0.5 * fw, w) - max(d - 0.5 * fw, -w)) / fw, 0.0, 1.0);
}
// Integral of a dash pattern (period p, dash length l) from 0 to x.
float dashI(float x, float p, float l) { return floor(x / p) * l + min(mod(x, p), l); }
float dashes(float s, float fs, float p, float l) {
  fs = max(fs, 1e-4);
  return clamp((dashI(s + 0.5 * fs, p, l) - dashI(s - 0.5 * fs, p, l)) / fs, 0.0, 1.0);
}
// Axis-aligned box coverage in CSS px, anti-aliased at one device px.
float box(vec2 p, vec2 c, vec2 h) {
  vec2 q = (h - abs(p - c)) * uDpr + 0.5;
  return clamp(q.x, 0.0, 1.0) * clamp(q.y, 0.0, 1.0);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  float day = uW.x, dusk = uW.y, dark = uW.z;

  // Air: fog and rain haze, and what color the distance fades into.
  float fogDist = mix(15.0, 8.0, dark);
  // Fog by day is pale; at night it is the murk our own headlights light up.
  float fogTone = day * 0.26 + dusk * 0.15 + dark * 0.085;
  vec3 fogC = mix(uSurf, uInk, fogTone);
  float rainDist = 70.0;

  // Sky: flat, with a band of light low on the horizon at dusk and by day.
  float skyT = day * 0.045 + dusk * 0.02 + dark * 0.006;
  float above = max(0.0, uHorizon - p.y);
  float bandT = (dusk * 0.085 + day * 0.03) * exp(-above / (0.2 * uGlassH));
  vec3 col = mix(uSurf, uInk, skyT + bandT);

  // Hills: a low silhouette on the horizon, drifting with the bend.
  float hx = p.x + uK * 9.0e4;
  float hh = (0.55 + 0.25 * sin(hx * 0.0041 + 1.3) + 0.14 * sin(hx * 0.0117 + 0.4) + 0.06 * sin(hx * 0.031)) * 0.07 * uGlassH;
  float hillT = uLight > 0.5 ? skyT + bandT + 0.035 : max(0.008, day * 0.085 + dusk * 0.03 + dark * 0.012);
  float hill = clamp((p.y - (uHorizon - hh)) * uDpr + 0.5, 0.0, 1.0) * step(p.y, uHorizon + 1.0);
  col = mix(col, mix(T(hillT), fogC, max(uFog * 0.92, uRain * 0.35)), hill);
  col = mix(col, fogC, uFog * 0.85 * (1.0 - hill));

  if (p.y > uHorizon) {
    float dy = p.y - uHorizon;
    float z = uCamH * uF / dy;
    float X = (p.x - uCx) * z / uF;
    float u = uCamU + X - uK * z * z;
    float fu = fwidth(u);
    float s = z + uTravel;
    float fs = fwidth(s);

    // Ground, shoulder and asphalt. Wet asphalt is darker by day.
    float offT = day * 0.095 + dusk * 0.04 + dark * 0.014;
    float roadT = day * mix(0.17, 0.13, uRain) + dusk * 0.065 + dark * 0.026;
    // Our headlights light the road just ahead (dark and dusk), within the lane cone.
    float lit = (dark + dusk * 0.5) * exp(-z / 38.0) * band(u - uCamU, 4.5 + z * 0.12, fu);
    roadT += lit * 0.05;
    vec3 g = T(offT);
    g = mix(g, T(offT + 0.02), band(u, 5.0, fu));
    g = mix(g, T(roadT), band(u, 3.75, fu));

    // Markings. Retroreflective at night (seen only in the headlights), and weaker when wet.
    float vis = day * exp(-z / 600.0) + dusk * exp(-z / 110.0) + dark * (1.0 - smoothstep(6.0, 48.0, z));
    vis *= mix(1.0, mix(0.8, 0.5, dark + dusk * 0.5), uRain);
    float edge = band(u - 3.6, 0.075, fu) + band(u + 3.6, 0.075, fu);
    float center = band(u, 0.07, fu) * dashes(s, fs, 12.0, 3.0);
    vec3 markInk = T(mix(0.55, 0.85, day));
    g = mix(g, markInk, clamp(edge, 0.0, 1.0) * vis);
    g = mix(g, uAcc, center * vis * mix(0.75, 1.0, day));

    float air = exp(-z * (uFog / fogDist + uRain / rainDist));
    col = mix(fogC, g, air);
  }

  // Delineator posts both sides, every 40 m, nearest drawn last.
  for (int k = ${MAX_POSTS - 1}; k >= 0; k--) {
    float z = float(k) * 40.0 + 40.0 - mod(uTravel, 40.0);
    float sc = uF / z;
    float gy = uHorizon + uCamH * sc;
    if (z < 2.5 || p.y > gy + 2.0 || p.y < gy - 1.3 * sc - 2.0) continue;
    float air = exp(-z * (uFog / fogDist + uRain / rainDist));
    for (int side = 0; side < 2; side++) {
      float u = side == 0 ? 5.7 : -5.7;
      float sx = uCx + (u + uK * z * z - uCamU) * sc;
      vec2 h = vec2(max(0.05 * sc, 0.5), 0.55 * sc);
      float post = box(p, vec2(sx, gy - h.y), h) * day * 0.8;
      col = mix(col, mix(fogC, T(0.5), air), post);
      vec2 rh = vec2(max(0.06 * sc, 0.6), max(0.09 * sc, 0.6));
      float refl = box(p, vec2(sx, gy - 1.0 * sc), rh);
      float rv = max(day * 0.6, (dark + dusk) * (1.0 - smoothstep(10.0, 110.0, z))) * air;
      col = mix(col, side == 0 ? T(0.8) : uAcc, refl * rv);
    }
  }

  // Vehicles: a faint body by day and dusk, and lights. Sorted far to near on the CPU.
  float lightsOn = dusk + dark;
  for (int i = 0; i < ${MAX_CARS}; i++) {
    vec4 c = uCars[i];
    if (c.w < 0.5 || c.y < 4.0) continue;
    float z = c.y;
    float sc = uF / z;
    float gy = uHorizon + uCamH * sc;
    float sx = uCx + (c.x + uK * z * z - uCamU) * sc;
    if (abs(p.x - sx) > 1.4 * sc + 40.0 || p.y < gy - 1.7 * sc - 2.0 || p.y > gy + 2.6 * sc + 40.0) continue;
    float air = exp(-z * (uFog / (fogDist * 1.6) + uRain / (rainDist * 1.4)));
    // Close by, a car slips out of view rather than filling the glass.
    float near = smoothstep(7.0, 18.0, z);
    float bodyA = (day * 0.95 + dusk * 0.6 + dark * 0.2) * air * near;
    float bodyT = day * 0.3 + dusk * 0.02 + dark * 0.0;
    col = mix(col, T(bodyT), box(p, vec2(sx, gy - 0.55 * sc), vec2(0.9, 0.42) * sc) * bodyA);
    col = mix(col, T(bodyT), box(p, vec2(sx, gy - 1.12 * sc), vec2(0.72, 0.2) * sc) * bodyA);
    col = mix(col, T(bodyT + 0.12 * day), box(p, vec2(sx, gy - 1.1 * sc), vec2(0.6, 0.12) * sc) * bodyA * (c.z > 0.5 ? 0.0 : 1.0));
    bool ahead = c.z > 0.5;
    vec3 lc = ahead ? uAcc : uHead;
    float la = (ahead ? mix(0.35, 1.0, lightsOn) : lightsOn) * clamp(air * 1.2, 0.0, 1.0) * near;
    vec2 lh = max(ahead ? vec2(0.13, 0.06) * sc : vec2(0.14, 0.07) * sc, vec2(0.9, 0.7));
    float ly = gy - (ahead ? 0.86 : 0.62) * sc;
    for (int k = 0; k < 2; k++) {
      float lx = sx + (k == 0 ? -0.66 : 0.66) * sc;
      col = mix(col, lc, box(p, vec2(lx, ly), lh) * la);
      // Wet road: a crisp streak below each light.
      float len = (gy - ly) * 2.4 + 6.0;
      float ry = gy + 0.5 * len;
      float f = clamp((p.y - gy) / len, 0.0, 1.0);
      col = mix(col, lc, box(p, vec2(lx, ry), vec2(lh.x * 0.8, 0.5 * len)) * la * uRain * 0.38 * (1.0 - f));
    }
  }

  o = vec4(col, 1.0);
}`;

export const WIPE_FS = `#version 300 es
precision highp float;
uniform sampler2D uPrev;
uniform vec2 uRes;      // mask size in texels
uniform vec2 uSize;     // canvas size in CSS px
uniform vec2 uA;
uniform vec2 uB;
uniform float uR;
uniform float uOn;
uniform float uDecay;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float v = texture(uPrev, uv).r - uDecay;
  vec2 p = vec2(uv.x, 1.0 - uv.y) * uSize;
  vec2 ab = uB - uA;
  float t = clamp(dot(p - uA, ab) / max(dot(ab, ab), 1e-3), 0.0, 1.0);
  float d = length(p - uA - ab * t);
  float brush = (1.0 - smoothstep(uR * 0.6, uR, d)) * uOn;
  o = vec4(max(v, brush), 0.0, 0.0, 1.0);
}`;

export const GLASS_FS = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform sampler2D uWipe;
uniform vec2 uRes;
uniform vec2 uSize;
uniform float uDpr;
uniform float uTime;
uniform float uRain;      // 0..1, how much water is on the glass
uniform float uRun;       // running drops on (off under reduced motion)
uniform float uScale;     // drop size scale
uniform vec4 uGlass;      // top, bottom (dash line at the centre), pillar inset at top, at bottom
uniform vec3 uBow;        // top bow, bottom bow, corner radius
uniform vec2 uWipeTexel;
uniform vec3 uLineC;
uniform vec3 uHi;
uniform vec3 uShade;
uniform vec3 uHaze;
uniform float uBlur;     // mip level of the wet film
out vec4 o;

vec3 hash3(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yxx) * q.zyx);
}

vec2 tc(vec2 q) { return vec2(q.x / uSize.x, 1.0 - q.y / uSize.y); }

// Rounded intersection of two signed distances (negative inside).
float rmax(float a, float b, float r) {
  vec2 q = vec2(a + r, b + r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// One layer of beads on a grid. Returns the bead mask, writes the local lens coordinate and radius.
float beads(vec2 p, float cell, float seed, float cover, float epochRate, out vec2 lq, out float R) {
  vec2 id = floor(p / cell);
  vec2 q = fract(p / cell) - 0.5;
  vec3 n = hash3(id + seed);
  float life = uTime * epochRate + n.x * 7.0;
  vec3 m = hash3(id + seed + floor(life) * 17.17);
  float rr = mix(0.08, 0.27, m.x * m.x);
  vec2 c = (m.yz - 0.5) * 2.0 * (0.47 - rr);
  // Each bead has its own threshold, so as the glass refills after a wipe the beads come back one by one.
  float th = fract(n.z + m.x * 3.1) * 0.98;
  float grow = smoothstep(th, th + 0.1, cover) * smoothstep(0.0, 0.04, fract(life));
  R = rr * grow * cell;
  vec2 d = (q - c) * cell;
  d.y *= 1.08;
  lq = d / max(R, 1e-3);
  float L = length(lq);
  return clamp((1.0 - L) * R * uDpr, 0.0, 1.0) * step(0.35, R);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  // Textures are stored bottom row first; p runs top down.
  vec2 uv = vec2(p.x / uSize.x, 1.0 - p.y / uSize.y);

  // Windshield outline: curved top and dash line, pillars leaning in toward the roof.
  float hw = 0.5 * uSize.x;
  float nx = (p.x - hw) / hw;
  float yT = uGlass.x + uBow.x * nx * nx;
  float yB = uGlass.y - uBow.y * nx * nx;
  float dTop = (yT - p.y) / sqrt(1.0 + pow(2.0 * uBow.x * nx / hw, 2.0));
  float dBot = (p.y - yB) / sqrt(1.0 + pow(2.0 * uBow.y * nx / hw, 2.0));
  float t = clamp((p.y - yT) / max(1.0, yB - yT), 0.0, 1.0);
  float inset = mix(uGlass.z, uGlass.w, t);
  float slope = (uGlass.w - uGlass.z) / max(1.0, uGlass.y - uGlass.x);
  float dSide = (inset - min(p.x, uSize.x - p.x)) / sqrt(1.0 + slope * slope);
  float d = rmax(max(dTop, dBot), dSide, uBow.z);
  float inside = clamp(-d * uDpr + 0.5, 0.0, 1.0);
  float stroke = clamp((1.0 - abs(d + 1.0)) * uDpr + 0.5, 0.0, 1.0);
  if (inside <= 0.0 && stroke <= 0.0) { o = vec4(0.0); return; }

  float w = texture(uWipe, uv).r;
  float cover = uRain * (1.0 - w);

  // The edge of a wiped patch holds a little water and bends the view.
  float wx = texture(uWipe, uv + vec2(uWipeTexel.x, 0.0)).r - texture(uWipe, uv - vec2(uWipeTexel.x, 0.0)).r;
  float wy = texture(uWipe, uv - vec2(0.0, uWipeTexel.y)).r - texture(uWipe, uv + vec2(0.0, uWipeTexel.y)).r;
  vec2 bend = vec2(wx, wy) * 14.0 * uRain;

  // Running drops: one per column, stick and slip down the glass, leaving a clear trail.
  float trail = 0.0;
  float runMask = 0.0;
  vec2 runLq = vec2(0.0);
  float runR = 1.0;
  if (uRun > 0.5 && cover > 0.05) {
    float cw = 92.0 * uScale;
    float col = floor(p.x / cw);
    vec3 n = hash3(vec2(col, 3.7));
    float span = uSize.y * 1.3 + 200.0;
    float tt = uTime * mix(0.35, 0.8, n.y) + n.x * 9.0;
    float prog = (floor(tt) + pow(fract(tt), 5.0)) * mix(38.0, 70.0, n.z) * uScale;
    float yd = mod(prog + n.x * span, span) - 120.0;
    float xd = (col + 0.5 + (n.z - 0.5) * 0.5) * cw + sin(yd * 0.025 + n.y * 6.28) * 5.0 * uScale;
    float rr = mix(5.5, 9.0, n.y) * uScale;
    vec2 dd = p - vec2(xd, yd);
    float on = smoothstep(0.55, 0.75, cover / max(uRain, 1e-3)) * step(0.35, n.x);
    runLq = dd / vec2(rr, rr * 1.25);
    runR = rr;
    runMask = clamp((1.0 - length(runLq)) * rr * uDpr, 0.0, 1.0) * on;
    float back = yd - p.y;
    float tl = 170.0 * uScale;
    float tw = rr * 0.8 * (1.0 - back / tl);
    trail = step(0.0, back) * step(back, tl) * clamp((tw - abs(dd.x)) * uDpr + 0.5, 0.0, 1.0) * on;
  }

  // Beads: a dense small layer and a sparse larger one. A trail has swept them away.
  vec2 lq1, lq2;
  float R1, R2;
  float sweep = 1.0 - trail;
  float b1 = beads(p, 19.0 * uScale, 1.0, cover * sweep, 0.05, lq1, R1);
  float b2 = beads(p + 11.0, 40.0 * uScale, 7.0, cover * 0.75 * sweep, 0.035, lq2, R2);
  float bm = max(b1, b2);
  vec2 lq = b2 > b1 ? lq2 : lq1;
  float R = b2 > b1 ? R2 : R1;
  if (runMask > 0.0) { bm = max(bm, runMask); lq = runLq; R = runR; }

  // A film of fine water softens the view wherever the glass is wet.
  float film = cover * (1.0 - trail * 0.9);
  vec3 base = textureLod(uScene, tc(p + bend), film * uBlur).rgb;
  base = mix(base, uHaze, film * 0.22);

  vec3 col = base;
  if (bm > 0.0) {
    // A drop is a small lens: it shows a wider view, upside down.
    vec2 centre = p - lq * R;
    vec2 sp = centre - lq * R * 3.2 + vec2(0.0, -R * 1.5);
    vec3 dc = textureLod(uScene, clamp(tc(sp), 0.0, 1.0), 0.0).rgb;
    float L = length(lq);
    dc = mix(dc, uShade, smoothstep(0.62, 1.0, L) * mix(0.25, 0.7, clamp(lq.y * 0.5 + 0.5, 0.0, 1.0)));
    float hi = (1.0 - smoothstep(0.13, 0.2, length(lq - vec2(-0.3, -0.42)))) * step(3.0, R);
    dc = mix(dc, uHi, hi * 0.75);
    col = mix(base, dc, bm);
  }

  col = mix(col, uLineC, stroke);
  float a = max(inside, stroke);
  o = vec4(col * a, a);
}`;

export function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`Shader: ${log}`);
  }
  return s;
}

export function program(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!;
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
    throw new Error(`Program: ${log}`);
  }
  return p;
}

export function uniforms<const N extends readonly string[]>(gl: WebGL2RenderingContext, p: WebGLProgram, names: N) {
  const u = {} as Record<N[number], WebGLUniformLocation | null>;
  for (const n of names) u[n as N[number]] = gl.getUniformLocation(p, n);
  return u;
}
