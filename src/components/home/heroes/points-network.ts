import { rng } from "./rng";

/**
 * The point cloud for the points hero: a stack interchange where two freeways cross, four flyover ramps
 * on piers, four loop-free right-turn ramps, an arterial grid, low buildings and sparse ground returns,
 * all as points, the way a mobile LiDAR scan of a corridor looks. Procedural and not a real place.
 *
 * World units: the interchange core is about 1.2 across, x east, y north, z up.
 */

/** What a point is. The shaders read it from `info.x`. */
export const KIND = {
  ground: 0,
  edge: 1,
  dash: 2,
  fill: 3,
  car: 4,
  pier: 5,
  roof: 6,
} as const;

export type PointCloud = {
  count: number;
  /** x, y, z per point (world). */
  pos: Float32Array;
  /** kind, arc length along the road, seed (0 to 1), and weight (or signed speed for car lanes). */
  info: Float32Array;
};

type V2 = [number, number];

type Line = { off: number; dash?: number };
type Lane = { off: number; dir: 1 | -1; speed: number };
type Road = {
  path: (t: number) => V2;
  /** Elevation at parameter t and world point (x, y). */
  z?: (t: number, x: number, y: number) => number;
  lines: Line[];
  lanes: Lane[];
  /** Pavement fill between these lateral offsets (pairs). */
  fill?: [number, number][];
  piers?: boolean;
  weight: number;
};

const EXTENT = 2.8;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Freeway B rises over freeway A at the crossing. */
const B_RISE = 0.06;
const zB = (x: number) => B_RISE * (1 - smooth(0.2, 0.62, Math.abs(x)));
/** A gentle S-bend away from the core, so the corridors do not read as ruled lines. */
const bend = (u: number) => {
  const a = Math.abs(u) - 0.75;
  return a > 0 ? Math.sign(u) * 0.09 * a * a : 0;
};
/** Elevation of whichever freeway is nearer the point: A runs north-south at grade, B east-west. */
const freewayZ = (x: number, y: number) => (Math.abs(x) < Math.abs(y) ? 0 : zB(x));

const rot = ([x, y]: V2, k: number): V2 => {
  // Quarter turns counterclockwise. Right-hand traffic maps onto itself.
  for (let i = 0; i < k; i++) [x, y] = [-y, x];
  return [x, y];
};

const bezier = (p0: V2, p1: V2, p2: V2, p3: V2) => (t: number): V2 => {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
};

/** Six lanes, three each way, either side of a narrow median. Offsets are to the right of travel. */
function freewayCross(): Pick<Road, "lines" | "lanes" | "fill"> {
  const m = 0.022;
  const lane = 0.0135;
  const lines: Line[] = [];
  const lanes: Lane[] = [];
  for (const side of [1, -1] as const) {
    lines.push({ off: side * m }, { off: side * (m + 3 * lane) });
    lines.push({ off: side * (m + lane), dash: 0.05 }, { off: side * (m + 2 * lane), dash: 0.05 });
    for (let i = 0; i < 3; i++) lanes.push({ off: side * (m + lane * (i + 0.5)), dir: side, speed: 0.15 - i * 0.02 });
  }
  return {
    lines,
    lanes,
    fill: [
      [m, m + 3 * lane],
      [-m - 3 * lane, -m],
    ],
  };
}

function roads(): Road[] {
  const list: Road[] = [];
  const fw = freewayCross();
  // Freeway A, north-south, at grade.
  list.push({ path: (t) => [bend(-EXTENT + t * 2 * EXTENT), -EXTENT + t * 2 * EXTENT], ...fw, weight: 1 });
  // Freeway B, east-west, rising over A.
  list.push({
    path: (t) => [-EXTENT + t * 2 * EXTENT, -bend(-EXTENT + t * 2 * EXTENT)],
    z: (_t, x) => zB(x),
    ...fw,
    piers: true,
    weight: 1,
  });

  const ramp = (): Pick<Road, "lines" | "lanes" | "fill"> => ({
    lines: [{ off: 0.0085 }, { off: -0.0085 }],
    lanes: [{ off: 0, dir: 1, speed: 0.1 }],
    fill: [[-0.0085, 0.0085]],
  });

  for (let k = 0; k < 4; k++) {
    // Left turn as a flyover: leaves the right side, sweeps across the core high up, joins on the right.
    const p0 = rot([0.082, -0.66], k);
    const p1 = rot([0.082, -0.16], k);
    const p2 = rot([-0.16, 0.082], k);
    const p3 = rot([-0.66, 0.082], k);
    const peak = k % 2 ? 0.13 : 0.19;
    const z0 = freewayZ(...p0);
    const z3 = freewayZ(...p3);
    list.push({
      path: bezier(p0, p1, p2, p3),
      z: (t) => z0 + (z3 - z0) * t + peak * smooth(0, 0.42, t) * smooth(1, 0.58, t),
      ...ramp(),
      piers: true,
      weight: 0.95,
    });
    // Right turn at grade, climbing to meet B where it is raised.
    const r0 = rot([0.082, -0.44], k);
    const r1 = rot([0.082, -0.24], k);
    const r2 = rot([0.24, -0.082], k);
    const r3 = rot([0.44, -0.082], k);
    const y0 = freewayZ(...r0);
    const y3 = freewayZ(...r3);
    list.push({
      path: bezier(r0, r1, r2, r3),
      z: (t) => y0 + (y3 - y0) * smooth(0, 1, t),
      ...ramp(),
      piers: true,
      weight: 0.9,
    });
  }

  // Arterial grid, two lanes and a center line, kept clear of the interchange core.
  const art = (): Pick<Road, "lines" | "lanes"> => ({
    lines: [{ off: 0.016 }, { off: -0.016 }, { off: 0, dash: 0.03 }],
    lanes: [
      { off: 0.008, dir: 1, speed: 0.07 },
      { off: -0.008, dir: -1, speed: 0.07 },
    ],
  });
  for (const c of [-2.4, -1.6, -0.92, 0.92, 1.6, 2.4]) {
    list.push({ path: (t) => [c, -EXTENT + t * 2 * EXTENT], ...art(), weight: 0.62 });
    list.push({ path: (t) => [-EXTENT + t * 2 * EXTENT, c], ...art(), weight: 0.62 });
  }
  return list;
}

/**
 * Builds the cloud. `density` scales every spacing (1 on desktop, lower on phones), so the look holds and
 * only the point count changes.
 */
export function buildNetwork(density = 1): PointCloud {
  const rand = rng(4021);
  const pos: number[] = [];
  const info: number[] = [];
  const add = (x: number, y: number, z: number, kind: number, s: number, seed: number, w: number) => {
    pos.push(x, y, z);
    info.push(kind, s, seed, w);
  };
  const step = 0.0048 / density;

  // Coarse occupancy, so ground returns and buildings keep off the pavement.
  const CELL = 0.03;
  const taken = new Set<number>();
  const key = (x: number, y: number) => Math.floor(x / CELL + 1000) * 4096 + Math.floor(y / CELL + 1000);
  const mark = (x: number, y: number) => taken.add(key(x, y));
  const near = (x: number, y: number) => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (taken.has(key(x + i * CELL, y + j * CELL))) return true;
    return false;
  };

  for (const road of roads()) {
    // Sample the centerline finely, then walk it by arc length.
    const N = 1200;
    const xs = new Float64Array(N + 1);
    const ys = new Float64Array(N + 1);
    const acc = new Float64Array(N + 1);
    for (let i = 0; i <= N; i++) {
      const [x, y] = road.path(i / N);
      xs[i] = x;
      ys[i] = y;
      acc[i] = i ? acc[i - 1] + Math.hypot(x - xs[i - 1], y - ys[i - 1]) : 0;
    }
    const len = acc[N];
    let j = 0;
    const at = (s: number) => {
      while (j < N - 1 && acc[j + 1] < s) j++;
      while (j > 0 && acc[j] > s) j--;
      const f = (s - acc[j]) / Math.max(1e-9, acc[j + 1] - acc[j]);
      const x = xs[j] + (xs[j + 1] - xs[j]) * f;
      const y = ys[j] + (ys[j + 1] - ys[j]) * f;
      const dx = xs[j + 1] - xs[j];
      const dy = ys[j + 1] - ys[j];
      const d = Math.hypot(dx, dy) || 1;
      const t = (j + f) / N;
      return { x, y, nx: dy / d, ny: -dx / d, t, z: road.z ? road.z(t, x, y) : 0 };
    };
    const inside = (x: number, y: number) => Math.abs(x) < EXTENT && Math.abs(y) < EXTENT;

    for (const line of road.lines) {
      j = 0;
      for (let s = 0; s <= len; s += step) {
        if (line.dash && (s / line.dash) % 1 > 0.42) continue;
        const p = at(s);
        const x = p.x + p.nx * line.off + (rand() - 0.5) * step * 0.25;
        const y = p.y + p.ny * line.off + (rand() - 0.5) * step * 0.25;
        if (!inside(x, y)) continue;
        add(x, y, p.z, line.dash ? KIND.dash : KIND.edge, s, rand(), road.weight);
        mark(x, y);
      }
    }
    for (const lane of road.lanes) {
      j = 0;
      const laneSeed = rand();
      for (let s = 0; s <= len; s += step * 0.9) {
        const p = at(s);
        const x = p.x + p.nx * lane.off;
        const y = p.y + p.ny * lane.off;
        if (!inside(x, y)) continue;
        add(x, y, p.z + 0.0015, KIND.car, s, laneSeed, lane.dir * lane.speed);
      }
    }
    if (road.fill) {
      for (const [a, b] of road.fill) {
        const n = Math.round(((len * (b - a)) / (step * step)) * 0.09);
        for (let i = 0; i < n; i++) {
          const s = rand() * len;
          j = Math.min(j, N - 1);
          const p = at(s);
          const o = a + rand() * (b - a);
          const x = p.x + p.nx * o;
          const y = p.y + p.ny * o;
          if (!inside(x, y)) continue;
          add(x, y, p.z, KIND.fill, s, rand(), road.weight);
        }
      }
    }
    if (road.piers) {
      // A column of returns under the deck wherever it is raised, every so often.
      j = 0;
      const gap = 0.075;
      for (let s = gap * 0.5; s <= len; s += gap) {
        const p = at(s);
        if (p.z < 0.018 || !inside(p.x, p.y)) continue;
        const dz = 0.0045 / Math.sqrt(density);
        for (let z = 0; z < p.z - 0.006; z += dz) add(p.x, p.y, z, KIND.pier, s, rand(), 1);
      }
    }
  }

  // Low buildings in the blocks: roof outlines and a sparse roof grid, corners dropped to the ground.
  for (let tries = 0, placed = 0; tries < 2600 && placed < 150; tries++) {
    const cx = (rand() * 2 - 1) * (EXTENT - 0.1);
    const cy = (rand() * 2 - 1) * (EXTENT - 0.1);
    if (Math.abs(cx) < 0.7 && Math.abs(cy) < 0.7) continue;
    const w = 0.05 + rand() * 0.11;
    const d = 0.05 + rand() * 0.09;
    let clear = true;
    for (let x = cx - w / 2 - CELL; x <= cx + w / 2 + CELL && clear; x += CELL * 0.5) {
      for (let y = cy - d / 2 - CELL; y <= cy + d / 2 + CELL; y += CELL * 0.5) {
        if (near(x, y)) {
          clear = false;
          break;
        }
      }
    }
    if (!clear) continue;
    placed++;
    const h = 0.012 + rand() * rand() * 0.075;
    const seed = rand();
    const per = step * 1.25;
    const x0 = cx - w / 2;
    const y0 = cy - d / 2;
    const perim = 2 * (w + d);
    for (let s = 0; s < perim; s += per) {
      let x: number;
      let y: number;
      if (s < w) [x, y] = [x0 + s, y0];
      else if (s < w + d) [x, y] = [x0 + w, y0 + s - w];
      else if (s < 2 * w + d) [x, y] = [x0 + w - (s - w - d), y0 + d];
      else [x, y] = [x0, y0 + d - (s - 2 * w - d)];
      add(x, y, h, KIND.roof, s, rand(), 0.9);
    }
    const g = 0.016 / Math.sqrt(density);
    for (let x = x0 + g; x < x0 + w - g * 0.5; x += g) {
      for (let y = y0 + g; y < y0 + d - g * 0.5; y += g) add(x, y, h, KIND.roof, 0, rand(), 0.45);
    }
    for (const [x, y] of [
      [x0, y0],
      [x0 + w, y0],
      [x0 + w, y0 + d],
      [x0, y0 + d],
    ] as V2[]) {
      for (let z = 0; z < h; z += 0.006) add(x, y, z, KIND.pier, 0, seed, 0.8);
    }
    for (let x = x0 - CELL; x <= x0 + w + CELL; x += CELL) for (let y = y0 - CELL; y <= y0 + d + CELL; y += CELL) mark(x, y);
  }

  // Ground returns: a jittered grid, thinned away from the core, kept off roads and roofs.
  const g = 0.034 / Math.sqrt(density);
  for (let x = -EXTENT; x <= EXTENT; x += g) {
    for (let y = -EXTENT; y <= EXTENT; y += g) {
      const px = x + (rand() - 0.5) * g * 0.8;
      const py = y + (rand() - 0.5) * g * 0.8;
      if (near(px, py)) continue;
      add(px, py, (rand() - 0.5) * 0.003, KIND.ground, 0, rand(), 1);
    }
  }

  return { count: pos.length / 3, pos: new Float32Array(pos), info: new Float32Array(info) };
}
