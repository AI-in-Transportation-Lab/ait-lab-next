/**
 * The world behind the ASCII camera hero: a six-lane divided highway at night seen from a traffic camera on
 * a pole beside it, a sign gantry and an overpass across it, and a small traffic simulation (car following
 * and lane changes). Shared by the WebGL renderer and the still 2D fallback. Units are metres and seconds;
 * the camera looks down the road toward -z, traffic on +x drives away from it and traffic on -x toward it.
 */
import { rng } from "./rng";

/* ------------------------------------------------------------------------------------------------ */
/* Road layout                                                                                      */
/* ------------------------------------------------------------------------------------------------ */

export const Z_NEAR = 60;
export const Z_FAR = -620;
const LANE = 3.6;
/** Lane centres. 0 to 2 drive away (+x side), 3 to 5 come toward the camera (-x side). Index 0 and 3 are the inside (fast) lanes. */
export const LANE_X = [3.0, 6.6, 10.2, -3.0, -6.6, -10.2];
/** Street lights on the median, every LAMP_STEP metres from LAMP_Z0 down the road. Must match the scene shader. */
export const LAMP_STEP = 50;
export const LAMP_Z0 = -30;
export const LAMP_ARM = 5.2;

/** Fog distance (m): brightness falls as exp(-depth / FOG). Must match the scene shader. */
export const FOG = 240;

/** Face kinds, read by the scene shader. */
export const KIND = { solid: 0, road: 1, grass: 2, paint: 3, lamp: 4 } as const;

/**
 * Anything that takes quads: the GL vertex writer and the 2D fallback's list. Corners in order around the
 * face; `shade` is its brightness before fog (0 to 1).
 */
export type QuadSink = {
  quad(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    dx: number, dy: number, dz: number,
    shade: number, kind: number,
  ): void;
};

/** An axis-aligned box, all faces but the bottom. Lit from above and the camera's side (+x, +z). */
export function box(s: QuadSink, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, shade: number, kind: number = KIND.solid) {
  // z0 is the far end (more negative), z1 the near end.
  s.quad(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, shade, kind); // top
  s.quad(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, shade * 0.62, kind); // near (+z)
  s.quad(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, shade * 0.42, kind); // -x side
  s.quad(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, shade * 0.78, kind); // +x side
  s.quad(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, shade * 0.5, kind); // far (-z)
}

/** A flat rectangle on the ground (y), x0..x1 by z0..z1. */
function flat(s: QuadSink, x0: number, x1: number, z0: number, z1: number, y: number, shade: number, kind: number) {
  s.quad(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0, shade, kind);
}

/** The road, its paint, barriers, lights, a sign gantry and an overpass. Drawn in this order (ground first). */
export function buildStatic(s: QuadSink, ground: QuadSink = s) {
  // Ground and carriageways. Shoulders are a touch lighter than the verge, darker than the lanes.
  flat(ground, -400, 400, Z_FAR - 200, Z_NEAR, 0, 0.0, KIND.grass);
  for (const side of [1, -1]) {
    const a = side * 0.6;
    const b = side * 14.0;
    flat(ground, Math.min(a, b), Math.max(a, b), Z_FAR, Z_NEAR, 0.02, 0.045, KIND.road);
  }
  // Solid edge lines (inside and outside of each carriageway) and dashed lane lines.
  for (const side of [1, -1]) {
    for (const x of [1.2, 1.2 + LANE * 3]) {
      const cx = side * x;
      flat(ground, cx - 0.11, cx + 0.11, Z_FAR, Z_NEAR, 0.03, 0.8, KIND.paint);
    }
    for (const x of [1.2 + LANE, 1.2 + LANE * 2]) {
      const cx = side * x;
      for (let z = Z_NEAR; z > Z_FAR; z -= 12) flat(ground, cx - 0.1, cx + 0.1, z - 3, z, 0.03, 0.8, KIND.paint);
    }
  }

  // Median barrier and the guardrails with their posts.
  box(s, -0.3, 0.3, 0, 0.85, Z_FAR, Z_NEAR, 0.42);
  for (const side of [1, -1]) {
    const x = side * 14.4;
    box(s, x - 0.08, x + 0.08, 0.5, 0.78, Z_FAR, Z_NEAR, 0.5);
    for (let z = Z_NEAR; z > -320; z -= 4) box(s, x - 0.08, x + 0.08, 0, 0.6, z - 0.15, z, 0.36);
  }

  // Street lights on the median: a pole, two arms, a lamp head over each carriageway.
  for (let z = LAMP_Z0; z > Z_FAR; z -= LAMP_STEP) {
    box(s, -0.13, 0.13, 0, 11, z - 0.13, z + 0.13, 0.38);
    box(s, -LAMP_ARM, LAMP_ARM, 10.8, 11.0, z - 0.08, z + 0.08, 0.38);
    for (const side of [1, -1]) {
      const x = side * LAMP_ARM;
      box(s, x - 0.45, x + 0.45, 10.55, 10.8, z - 0.2, z + 0.2, 1, KIND.lamp);
    }
  }

  // Sign gantry: two posts, a truss beam, a sign over each carriageway.
  const gz = -62;
  for (const side of [1, -1]) box(s, side * 15.6 - 0.25, side * 15.6 + 0.25, 0, 8.8, gz - 0.25, gz + 0.25, 0.42);
  box(s, -16, 16, 8.0, 8.8, gz - 0.35, gz + 0.35, 0.36);
  box(s, -16, 16, 7.1, 7.3, gz - 0.3, gz + 0.3, 0.3);
  box(s, 2.6, 10.6, 5.7, 8.7, gz + 0.35, gz + 0.55, 0.62);
  box(s, -11.2, -4.2, 6.0, 8.5, gz + 0.35, gz + 0.55, 0.62);

  // Overpass: deck, parapet, piers, embankments down to the verge.
  const oz0 = -176;
  const oz1 = -166;
  box(s, -30, 30, 6.4, 7.7, oz0, oz1, 0.3);
  box(s, -30, 30, 7.7, 8.5, oz1 - 0.4, oz1, 0.46);
  box(s, -30, 30, 7.7, 8.5, oz0, oz0 + 0.4, 0.46);
  for (const x of [-19, 0, 19]) box(s, x - 0.7, x + 0.7, 0, 6.4, oz0 + 2, oz1 - 2, 0.3);
  for (const side of [1, -1]) {
    const a = side * 30;
    const b = side * 72;
    // Sloped top of the embankment and its near face (a triangle, as a quad with two equal corners).
    s.quad(a, 7.7, oz1, b, 0, oz1, b, 0, oz0, a, 7.7, oz0, 0.16, KIND.solid);
    s.quad(a, 0, oz1, b, 0, oz1, a, 7.7, oz1, a, 7.7, oz1, 0.1, KIND.solid);
  }
}

/* ------------------------------------------------------------------------------------------------ */
/* Traffic                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

export const MAX_VEHICLES = 30;
const KINDS = [
  // length, width, body bottom, body top, cabin top, cabin share of length
  { len: 4.6, wid: 1.85, b0: 0.28, b1: 1.0, c1: 1.45, cab: 0.5 },
  { len: 5.0, wid: 2.0, b0: 0.32, b1: 1.15, c1: 1.85, cab: 0.62 },
  { len: 16.5, wid: 2.55, b0: 1.0, b1: 3.9, c1: 3.2, cab: 2.5 },
] as const;

export type Traffic = {
  n: number;
  id: Int32Array;
  kind: Uint8Array;
  lane: Uint8Array;
  target: Uint8Array;
  x: Float32Array;
  z: Float32Array;
  v: Float32Array;
  want: Float32Array;
  shade: Float32Array;
  timer: Float32Array;
  nextId: number;
  rand: () => number;
};

const dirOf = (lane: number) => (lane < 3 ? -1 : 1);
const sideOf = (lane: number) => (lane < 3 ? 0 : 3);
export const lengthOf = (t: Traffic, i: number) => KINDS[t.kind[i]].len;

function pickKind(r: () => number) {
  const p = r();
  return p < 0.14 ? 2 : p < 0.42 ? 1 : 0;
}

/** Desired speed (m/s) for a vehicle kind in a lane: inside lanes faster, trucks slower. */
function wantFor(kind: number, laneInSide: number, r: () => number) {
  const base = kind === 2 ? 25 : [31.5, 29, 26.5][laneInSide];
  return base + (r() - 0.5) * 3.2;
}

function assign(t: Traffic, i: number, lane: number, z: number) {
  const r = t.rand;
  let kind = pickKind(r);
  // Trucks keep out of the inside lane.
  if (kind === 2 && lane % 3 === 0) kind = 0;
  t.kind[i] = kind;
  t.lane[i] = lane;
  t.target[i] = lane;
  t.x[i] = LANE_X[lane];
  t.z[i] = z;
  t.want[i] = wantFor(kind, lane % 3, r);
  t.v[i] = t.want[i];
  t.shade[i] = kind === 2 ? 0.34 + r() * 0.14 : 0.2 + r() * 0.34;
  t.timer[i] = 4 + r() * 14;
  t.id[i] = t.nextId;
  t.nextId = t.nextId >= 99 ? 1 : t.nextId + 1;
}

export function createTraffic(n: number, seed = 4): Traffic {
  const count = Math.min(MAX_VEHICLES, n);
  const t: Traffic = {
    n: count,
    id: new Int32Array(count),
    kind: new Uint8Array(count),
    lane: new Uint8Array(count),
    target: new Uint8Array(count),
    x: new Float32Array(count),
    z: new Float32Array(count),
    v: new Float32Array(count),
    want: new Float32Array(count),
    shade: new Float32Array(count),
    timer: new Float32Array(count),
    nextId: 1,
    rand: rng(seed),
  };
  // Spread along the visible road, more of them near the camera where they are big enough to read.
  const span = Z_NEAR - 20 - (Z_FAR + 60);
  for (let i = 0; i < count; i++) {
    const lane = i % 6;
    const f = (Math.floor(i / 6) + t.rand() * 0.8) / Math.ceil(count / 6);
    assign(t, i, lane, Z_NEAR - 20 - Math.pow(f, 1.25) * span);
  }
  return t;
}

/** The gap (m, bumper to bumper) to the nearest vehicle ahead of i within the lane at x, or Infinity. */
function gapAhead(t: Traffic, i: number, x: number, behindToo: boolean) {
  const dir = dirOf(t.lane[i]);
  const side = sideOf(t.lane[i]);
  let best = Infinity;
  let lead = -1;
  for (let k = 0; k < t.n; k++) {
    if (k === i || sideOf(t.lane[k]) !== side || Math.abs(t.x[k] - x) > 2.6) continue;
    const dz = (t.z[k] - t.z[i]) * dir;
    const gap = Math.abs(dz) - (lengthOf(t, i) + lengthOf(t, k)) / 2;
    if (dz > 0 || behindToo) {
      if (gap < best) {
        best = gap;
        lead = dz > 0 ? k : -1;
      }
    }
  }
  return { gap: best, lead };
}

/** Respawn i at the start of its direction, in the lane with the most room there. */
function respawn(t: Traffic, i: number) {
  const dir = dirOf(t.lane[i]);
  const side = sideOf(t.lane[i]);
  const start = dir < 0 ? Z_NEAR + 10 : Z_FAR + 10;
  let bestLane = side;
  let bestRoom = -Infinity;
  for (let l = side; l < side + 3; l++) {
    let room = Infinity;
    for (let k = 0; k < t.n; k++) {
      if (k === i || t.lane[k] !== l) continue;
      room = Math.min(room, (t.z[k] - start) * dir);
    }
    const jitter = t.rand() * 20;
    if (room + jitter > bestRoom) {
      bestRoom = room + jitter;
      bestLane = l;
    }
  }
  // Start far enough back that it does not land on the last vehicle in.
  const back = Math.max(0, 26 - bestRoom);
  assign(t, i, bestLane, start - dir * back);
}

/** Advance the traffic by dt seconds: car following, lane changes, wrap at the ends of the road. */
export function stepTraffic(t: Traffic, dt: number) {
  if (dt <= 0) return;
  for (let i = 0; i < t.n; i++) {
    const lane = t.lane[i];
    const dir = dirOf(lane);
    const side = sideOf(lane);
    const v = t.v[i];
    const safe = 10 + v * 1.25;
    const { gap, lead } = gapAhead(t, i, t.x[i], false);

    // Lane change: when held up, or now and then for no reason, if the next lane has room.
    t.timer[i] -= dt;
    if (t.target[i] === lane && (t.timer[i] <= 0 || (gap < safe * 1.2 && lead >= 0 && t.v[lead] < t.want[i] - 1.5))) {
      const inLane = lane - side;
      const options = inLane === 0 ? [1] : inLane === 2 ? [1] : t.rand() < 0.5 ? [0, 2] : [2, 0];
      for (const o of options) {
        const to = side + o;
        if (t.kind[i] === 2 && o === 0) continue;
        const ahead = gapAhead(t, i, LANE_X[to], true);
        if (ahead.gap > 14 + v * 0.7) {
          t.target[i] = to;
          break;
        }
      }
      t.timer[i] = 6 + t.rand() * 16;
    }
    const tx = LANE_X[t.target[i]];
    const dx = tx - t.x[i];
    const lat = 1.25 * dt;
    t.x[i] += Math.max(-lat, Math.min(lat, dx));
    if (Math.abs(tx - t.x[i]) < 0.02 && t.target[i] !== lane) {
      t.lane[i] = t.target[i];
      t.want[i] = wantFor(t.kind[i], t.lane[i] - side, t.rand);
    }

    // Follow: ease toward the desired speed, or toward the leader's when closing in.
    let goal = t.want[i];
    if (lead >= 0 && gap < safe) goal = Math.min(goal, t.v[lead] * Math.max(0.5, gap / safe));
    const rate = goal < v ? 4.5 : 1.6;
    t.v[i] += Math.max(-rate * dt, Math.min(rate * dt, goal - v));
    t.z[i] += dir * t.v[i] * dt;

    if ((dir < 0 && t.z[i] < Z_FAR) || (dir > 0 && t.z[i] > Z_NEAR + 14)) respawn(t, i);
  }
}

/** mph from m/s, for the readout. */
export const mph = (ms: number) => Math.round(ms * 2.23694);

/** Emit vehicle i as boxes: body and cabin (cars), cab and trailer (trucks). */
export function vehicleQuads(s: QuadSink, t: Traffic, i: number) {
  const k = KINDS[t.kind[i]];
  const x = t.x[i];
  const z = t.z[i];
  const dir = dirOf(t.lane[i]);
  const hw = k.wid / 2;
  const shade = t.shade[i];
  // Front is toward +z for traffic coming toward the camera, -z for traffic driving away.
  const front = z + (dir * k.len) / 2;
  const back = z - (dir * k.len) / 2;
  const z0 = Math.min(front, back);
  const z1 = Math.max(front, back);
  if (t.kind[i] === 2) {
    // Cab at the front, a gap, then the trailer.
    const cabFar = dir > 0 ? front - k.cab : front;
    const cabNear = dir > 0 ? front : front + k.cab;
    box(s, x - hw * 0.94, x + hw * 0.94, 0.5, k.c1, Math.min(cabFar, cabNear), Math.max(cabFar, cabNear), shade * 0.9);
    const tFar = dir > 0 ? z0 : z0 + k.cab + 0.6;
    const tNear = dir > 0 ? z1 - k.cab - 0.6 : z1;
    box(s, x - hw, x + hw, k.b0, k.b1, tFar, tNear, shade);
    return;
  }
  box(s, x - hw, x + hw, k.b0, k.b1, z0, z1, shade);
  // Cabin set back from the front, toward the rear.
  const cl = k.len * k.cab;
  const cMid = z - dir * k.len * 0.08;
  box(s, x - hw * 0.86, x + hw * 0.86, k.b1, k.c1, cMid - cl / 2, cMid + cl / 2, shade * 0.55);
}

/** The vehicle's bounding box corners for detection (min and max). */
export function vehicleBounds(t: Traffic, i: number, out: Float32Array) {
  const k = KINDS[t.kind[i]];
  out[0] = t.x[i] - k.wid / 2;
  out[1] = 0.1;
  out[2] = t.z[i] - k.len / 2;
  out[3] = t.x[i] + k.wid / 2;
  out[4] = Math.max(k.b1, k.c1);
  out[5] = t.z[i] + k.len / 2;
}

/**
 * The lights the camera sees on vehicle i: headlights for traffic coming toward it, tail lights for
 * traffic driving away (both on the vehicle's +z face). Writes up to two (x, y, z, strength) into out.
 */
export function vehicleLights(t: Traffic, i: number, out: Float32Array, at: number) {
  const k = KINDS[t.kind[i]];
  const toward = dirOf(t.lane[i]) > 0;
  const zf = t.z[i] + k.len / 2 + 0.05;
  const y = toward ? (t.kind[i] === 2 ? 1.0 : 0.72) : t.kind[i] === 2 ? 1.2 : 0.88;
  const dx = k.wid / 2 - 0.3;
  const s = toward ? 1 : 0.62;
  out[at] = t.x[i] - dx;
  out[at + 1] = y;
  out[at + 2] = zf;
  out[at + 3] = s;
  out[at + 4] = t.x[i] + dx;
  out[at + 5] = y;
  out[at + 6] = zf;
  out[at + 7] = s;
  return 2;
}

/* ------------------------------------------------------------------------------------------------ */
/* Camera                                                                                           */
/* ------------------------------------------------------------------------------------------------ */

export type Camera = {
  /** View-projection, column major, with the lens shift applied. */
  vp: Float32Array;
  eye: Float32Array;
  /** Canvas size in CSS px. */
  w: number;
  h: number;
  /** Focal length in CSS px (for sizes on screen). */
  focal: number;
  near: number;
};

export function createCamera(): Camera {
  return { vp: new Float32Array(16), eye: new Float32Array(3), w: 1, h: 1, focal: 1, near: 0.5 };
}

const tmpV = new Float32Array(16);
const tmpP = new Float32Array(16);

/**
 * Place the camera. It stands on a pole beside the road at `eye`, looks toward `look`, and the image is
 * shifted (an off-axis lens, as a tilt-shift camera would) so the road's vanishing point lands at
 * (vx, vy), fractions of the canvas.
 */
export function aimCamera(
  cam: Camera,
  w: number,
  h: number,
  o: { eye: [number, number, number]; look: [number, number, number]; fov: number; vx: number; vy: number },
) {
  cam.w = w;
  cam.h = h;
  cam.eye[0] = o.eye[0];
  cam.eye[1] = o.eye[1];
  cam.eye[2] = o.eye[2];
  // View matrix (lookAt).
  let fx = o.look[0] - o.eye[0];
  let fy = o.look[1] - o.eye[1];
  let fz = o.look[2] - o.eye[2];
  const fl = Math.hypot(fx, fy, fz);
  fx /= fl;
  fy /= fl;
  fz /= fl;
  // side = f x up(0,1,0)
  let sx = -fz;
  let sz = fx;
  const sl = Math.hypot(sx, sz);
  sx /= sl;
  sz /= sl;
  // up = side x f
  const ux = -sz * fy;
  const uy = sz * fx - sx * fz;
  const uz = sx * fy;
  const e = o.eye;
  const v = tmpV;
  v[0] = sx; v[4] = 0; v[8] = sz; v[12] = -(sx * e[0] + sz * e[2]);
  v[1] = ux; v[5] = uy; v[9] = uz; v[13] = -(ux * e[0] + uy * e[1] + uz * e[2]);
  v[2] = -fx; v[6] = -fy; v[10] = -fz; v[14] = fx * e[0] + fy * e[1] + fz * e[2];
  v[3] = 0; v[7] = 0; v[11] = 0; v[15] = 1;
  // Projection.
  const near = cam.near;
  const far = 1200;
  const f = 1 / Math.tan((o.fov * Math.PI) / 360);
  const p = tmpP;
  p.fill(0);
  p[0] = f / (w / h);
  p[5] = f;
  p[10] = (far + near) / (near - far);
  p[11] = -1;
  p[14] = (2 * far * near) / (near - far);
  cam.focal = (f * h) / 2;
  // vp = p * v
  const m = cam.vp;
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      m[c * 4 + r] = p[r] * v[c * 4] + p[4 + r] * v[c * 4 + 1] + p[8 + r] * v[c * 4 + 2] + p[12 + r] * v[c * 4 + 3];
    }
  }
  // Where the road's direction (-z) vanishes, before the shift, as a clip-space direction (w = 0 point).
  const cx = -m[8];
  const cy = -m[9];
  const cw = -m[11];
  const ndcX = cx / cw;
  const ndcY = cy / cw;
  const shiftX = o.vx * 2 - 1 - ndcX;
  const shiftY = 1 - o.vy * 2 - ndcY;
  for (let c = 0; c < 4; c++) {
    m[c * 4] += shiftX * m[c * 4 + 3];
    m[c * 4 + 1] += shiftY * m[c * 4 + 3];
  }
}

/**
 * Project a world point to CSS px on the canvas. Returns the depth (distance along the view), or 0 when the
 * point is behind the near plane. Writes x, y into out[at], out[at + 1].
 */
export function project(cam: Camera, x: number, y: number, z: number, out: Float32Array, at = 0) {
  const m = cam.vp;
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  if (w < cam.near) return 0;
  const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
  const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
  out[at] = (cx / w * 0.5 + 0.5) * cam.w;
  out[at + 1] = (0.5 - (cy / w) * 0.5) * cam.h;
  return w;
}
