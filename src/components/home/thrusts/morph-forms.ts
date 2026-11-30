/*
 * The four point forms the thrusts stage morphs between, one per thrust. Every form has exactly the same
 * number of points, so point i of one form flows into point i of the next. Each form is a list of parts
 * (a share of the points, a sampler, a brightness and a role), and the points of every form are sorted
 * left to right so a morph sweeps across the stage instead of scrambling.
 *
 * World space: z is up, the forms sit on the ground plane z = 0, about 2.8 units wide and 2 deep.
 */

export const FORMS = 4;

/** Role of a point within its form: plain, the one key element (paint yellow), or detail that recedes. */
export const ROLE = { plain: 0, key: 1, recede: 2, sweep: 3 } as const;

/** Where the camera sits for each form: heading and elevation in radians, distance in world units. */
export type FormCamera = { yaw: number; pitch: number; dist: number; lookZ: number };

export const CAMERAS: FormCamera[] = [
  { yaw: -0.42, pitch: 0.12, dist: 4.4, lookZ: 0.6 },
  { yaw: 0.62, pitch: 0.5, dist: 4.1, lookZ: 0.05 },
  { yaw: -0.82, pitch: 0.38, dist: 3.6, lookZ: 0.2 },
  { yaw: 0.28, pitch: 0.62, dist: 4.5, lookZ: 0.1 },
];

export type MorphCloud = {
  count: number;
  /** Positions per form, xyz, `count * 3` each. */
  pos: Float32Array[];
  /** Brightness per form, interleaved as vec4 (one lane per form). */
  weight: Float32Array;
  /** Role per form, interleaved as vec4. */
  role: Float32Array;
  /** One random number per point. */
  seed: Float32Array;
};

type Vec3 = [number, number, number];
type Rand = () => number;
type Part = { share: number; w: number | ((p: Vec3, r: Rand) => number); role: number; at: (r: Rand, i: number, n: number) => Vec3 };

function mulberry(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const gauss = (r: Rand) => (r() + r() + r() - 1.5) / 1.5;

/** A point on the segment a to b, with a little scatter so a line reads as scanned, not drawn. */
function onSegment(r: Rand, a: Vec3, b: Vec3, jitter: number): Vec3 {
  const t = r();
  return [
    lerp(a[0], b[0], t) + gauss(r) * jitter,
    lerp(a[1], b[1], t) + gauss(r) * jitter,
    lerp(a[2], b[2], t) + gauss(r) * jitter,
  ];
}

function onSphere(r: Rand, c: Vec3, rad: number): Vec3 {
  const u = r() * 2 - 1;
  const a = r() * TAU;
  const s = Math.sqrt(1 - u * u);
  return [c[0] + s * Math.cos(a) * rad, c[1] + s * Math.sin(a) * rad, c[2] + u * rad];
}

/** Fills a form from its parts, in proportion to their shares, then sorts it left to right. */
function build(n: number, parts: Part[], seed: number) {
  const r = mulberry(seed);
  const total = parts.reduce((s, p) => s + p.share, 0);
  const pts: { p: Vec3; w: number; role: number; key: number }[] = [];
  let left = n;
  parts.forEach((part, k) => {
    const m = k === parts.length - 1 ? left : Math.round((part.share / total) * n);
    left -= m;
    for (let i = 0; i < m; i++) {
      const p = part.at(r, i, m);
      const w = typeof part.w === "number" ? part.w : part.w(p, r);
      pts.push({ p, w, role: part.role, key: p[0] + p[1] * 0.35 + (r() - 0.5) * 0.5 });
    }
  });
  pts.sort((a, b) => a.key - b.key);
  return pts;
}

/* ---------- 1. Causal and responsible AI: a layered network that resolves into a few weighted paths ---------- */

function networkForm(n: number) {
  // Five layers across x, each a small grid of nodes in the y-z plane.
  const shape: [number, number][] = [
    [4, 3],
    [5, 4],
    [5, 4],
    [4, 3],
    [2, 1],
  ];
  const layers: Vec3[][] = shape.map(([cols, rows], li) => {
    const x = lerp(-1.35, 1.35, li / (shape.length - 1));
    const nodes: Vec3[] = [];
    for (let c = 0; c < cols; c++)
      for (let rr = 0; rr < rows; rr++)
        nodes.push([x, (c - (cols - 1) / 2) * 0.26, 0.6 + (rr - (rows - 1) / 2) * 0.36]);
    return nodes;
  });
  // The paths that carry the prediction: node index per layer. The first is the key one.
  const paths = [
    [5, 9, 6, 4, 0],
    [1, 2, 10, 7, 0],
    [10, 14, 13, 9, 1],
  ];
  const onPath = new Set<string>();
  paths.forEach((p) => p.slice(0, -1).forEach((a, l) => onPath.add(`${l}:${a}:${p[l + 1]}`)));
  const edges: [Vec3, Vec3][] = [];
  layers.slice(0, -1).forEach((from, l) =>
    from.forEach((a, i) =>
      layers[l + 1].forEach((b, j) => {
        if (!onPath.has(`${l}:${i}:${j}`)) edges.push([a, b]);
      }),
    ),
  );
  const nodes = layers.flat();
  const pathNodes = paths.map((p) => p.map((k, l) => layers[l][k]));
  const segs = (p: Vec3[]) => p.slice(0, -1).map((a, i) => [a, p[i + 1]] as [Vec3, Vec3]);

  return build(
    n,
    [
      // Every other connection: faint, and it recedes as the reader stays with the thrust.
      { share: 0.52, w: 0.34, role: ROLE.recede, at: (r) => onSegment(r, ...edges[Math.floor(r() * edges.length)], 0.004) },
      // Nodes, as small scanned spheres.
      { share: 0.16, w: 0.8, role: ROLE.plain, at: (r) => onSphere(r, nodes[Math.floor(r() * nodes.length)], 0.024) },
      // Two supporting paths, in ink.
      {
        share: 0.12,
        w: 0.95,
        role: ROLE.plain,
        at: (r) => {
          const s = segs(pathNodes[1 + Math.floor(r() * 2)]);
          return onSegment(r, ...s[Math.floor(r() * s.length)], 0.008);
        },
      },
      // The key path and its nodes, in paint.
      {
        share: 0.12,
        w: 1,
        role: ROLE.key,
        at: (r) => {
          const s = segs(pathNodes[0]);
          return onSegment(r, ...s[Math.floor(r() * s.length)], 0.01);
        },
      },
      { share: 0.05, w: 1, role: ROLE.key, at: (r) => onSphere(r, pathNodes[0][Math.floor(r() * 5)], 0.038) },
    ],
    11,
  );
}

/* ---------- 2. Emerging vehicle technologies: a LiDAR scan around an automated vehicle ---------- */

/** Boxes in the scene, as returns: [cx, cy, length, width, height]. */
const LEAD: [number, number, number, number, number] = [1.05, 0.0, 0.44, 0.2, 0.15];
const TRUCK: [number, number, number, number, number] = [-1.0, 0.36, 0.62, 0.24, 0.3];
const POLES: [number, number][] = [
  [-0.5, -0.74],
  [0.45, -0.74],
  [1.4, -0.74],
  [-1.2, 0.74],
  [0.1, 0.74],
];
const SENSOR: Vec3 = [0, 0, 0.2];
const BEAMS = 26;
const beamZ = (k: number) => (k / BEAMS) * 0.36;

/** True when a ground point is hidden from the sensor by the lead vehicle or the truck (a scan shadow). */
function shadowed(x: number, y: number) {
  const a = Math.atan2(y, x);
  const d = Math.hypot(x, y);
  for (const [cx, cy, l, w] of [LEAD, TRUCK]) {
    const ca = Math.atan2(cy, cx);
    const cd = Math.hypot(cx, cy);
    const half = Math.atan2(Math.max(l, w) * 0.55, cd);
    let da = Math.abs(a - ca);
    if (da > Math.PI) da = TAU - da;
    if (da < half && d > cd - l * 0.4) return true;
  }
  return false;
}

/** Returns on a box from scan lines at the beam heights, only on faces that look toward the sensor. */
function boxReturn(r: Rand, [cx, cy, l, w, h]: [number, number, number, number, number]): Vec3 {
  for (let tries = 0; tries < 8; tries++) {
    const z = beamZ(1 + Math.floor(r() * BEAMS * (h / 0.36)));
    if (z > h) continue;
    const faceX = cx > 0 ? cx - l / 2 : cx + l / 2;
    const faceY = cy > 0 ? cy - w / 2 : cy + w / 2;
    if (r() < 0.55) return [faceX, cy + (r() - 0.5) * w, z];
    return [cx + (r() - 0.5) * l, faceY, z];
  }
  return [cx, cy, h];
}

function lidarForm(n: number) {
  // Ground rings: radius grows with the beam angle, so the rings spread out with distance.
  const rings: number[] = [];
  for (let rad = 0.26; rad < 2.2; rad *= 1.085) rings.push(rad);
  const ringLen = rings.reduce((s, x) => s + x, 0);
  const pickRing = (r: Rand) => {
    let t = r() * ringLen;
    for (const rad of rings) if ((t -= rad) <= 0) return rad;
    return rings[rings.length - 1];
  };
  // Intensity: lane paint and curbs return bright.
  const intensity = (x: number, y: number) => {
    const ay = Math.abs(y);
    if (Math.abs(ay - 0.18) < 0.012 && Math.floor((x + 4) / 0.16) % 2 === 0) return 1;
    if (Math.abs(ay - 0.54) < 0.014) return 0.95;
    return ay > 0.56 ? 0.42 : 0.3;
  };

  return build(
    n,
    [
      {
        share: 0.58,
        w: (p) => intensity(p[0], p[1]),
        role: ROLE.sweep,
        at: (r) => {
          for (let tries = 0; tries < 12; tries++) {
            const rad = pickRing(r);
            const a = r() * TAU;
            const x = Math.cos(a) * rad * 1.15;
            const y = Math.sin(a) * rad * 0.82;
            if (Math.abs(x) > 1.75 || Math.abs(y) > 1.05) continue;
            if (shadowed(x, y)) continue;
            // Sidewalks sit a curb above the road.
            return [x, y, Math.abs(y) > 0.55 ? 0.035 : 0];
          }
          return [0, 0.9, 0.035];
        },
      },
      // Building fronts along both sides, as scan lines.
      {
        share: 0.1,
        w: 0.5,
        role: ROLE.sweep,
        at: (r) => {
          const side = r() < 0.5 ? -1 : 1;
          const x = lerp(-1.7, 1.7, r());
          return [x, side * 1.05, beamZ(Math.floor(r() * BEAMS))];
        },
      },
      { share: 0.06, w: 0.9, role: ROLE.sweep, at: (r) => boxReturn(r, LEAD) },
      { share: 0.06, w: 0.85, role: ROLE.sweep, at: (r) => boxReturn(r, TRUCK) },
      {
        share: 0.03,
        w: 0.85,
        role: ROLE.sweep,
        at: (r) => {
          const [x, y] = POLES[Math.floor(r() * POLES.length)];
          const a = r() * TAU;
          return [x + Math.cos(a) * 0.018, y + Math.sin(a) * 0.018, beamZ(Math.floor(r() * BEAMS))];
        },
      },
      // The automated vehicle itself, in paint: a body and a cabin, as a solid scan.
      {
        share: 0.13,
        w: 1,
        role: ROLE.key,
        at: (r) => {
          const cabin = r() < 0.38;
          const [l, w, z0, z1, x0] = cabin ? [0.24, 0.17, 0.11, 0.18, -0.03] : [0.46, 0.2, 0.025, 0.11, 0];
          // A point on the surface of the box, top included, bottom left open.
          const face = r();
          const u = r() - 0.5;
          const v = r();
          if (face < 0.3) return [x0 + u * l, (r() < 0.5 ? -0.5 : 0.5) * w, lerp(z0, z1, v)];
          if (face < 0.45) return [x0 + (r() < 0.5 ? -0.5 : 0.5) * l, u * w, lerp(z0, z1, v)];
          return [x0 + u * l, (v - 0.5) * w, z1];
        },
      },
      // The sensor on the roof.
      { share: 0.04, w: 1, role: ROLE.key, at: (r) => onSphere(r, SENSOR, 0.022) },
    ],
    23,
  );
}

/* ---------- 3. Safe System: a pedestrian on a crosswalk, inside nested protective envelopes ---------- */

function bodyPoint(r: Rand): Vec3 {
  // A person mid stride, crossing along +y, about 0.44 tall. Joints in world units.
  const px = 0.02;
  const py = -0.05;
  const hip: Vec3 = [px, py, 0.22];
  const neck: Vec3 = [px, py + 0.01, 0.37];
  const head: Vec3 = [px, py + 0.015, 0.41];
  const limbs: [Vec3, Vec3, number][] = [
    [hip, neck, 0.03],
    [hip, [px - 0.03, py + 0.07, 0.11], 0.016],
    [[px - 0.03, py + 0.07, 0.11], [px - 0.03, py + 0.11, 0.0], 0.014],
    [hip, [px + 0.03, py - 0.05, 0.11], 0.016],
    [[px + 0.03, py - 0.05, 0.11], [px + 0.03, py - 0.11, 0.01], 0.014],
    [[px, py + 0.01, 0.35], [px - 0.05, py - 0.05, 0.25], 0.012],
    [[px, py + 0.01, 0.35], [px + 0.05, py + 0.06, 0.25], 0.012],
  ];
  if (r() < 0.16) return onSphere(r, head, 0.032);
  const [a, b, rad] = limbs[r() < 0.3 ? 0 : 1 + Math.floor(r() * 6)];
  const c = onSegment(r, a, b, 0);
  const ang = r() * TAU;
  return [c[0] + Math.cos(ang) * rad, c[1] + Math.sin(ang) * rad * 0.8, c[2]];
}

function safeSystemForm(n: number) {
  const shells = [0.36, 0.62, 0.9];
  const center: Vec3 = [0.02, -0.05, 0];
  return build(
    n,
    [
      // Road surface along x, sparse.
      { share: 0.16, w: 0.24, role: ROLE.plain, at: (r) => [lerp(-1.7, 1.7, r()), lerp(-0.62, 0.62, r()), 0] },
      // Sidewalks, a curb up.
      {
        share: 0.08,
        w: 0.3,
        role: ROLE.plain,
        at: (r) => [lerp(-1.7, 1.7, r()), (r() < 0.5 ? -1 : 1) * lerp(0.64, 1.0, r()), 0.035],
      },
      // Curb lines and the lane line.
      {
        share: 0.07,
        w: 0.9,
        role: ROLE.plain,
        at: (r) => {
          const k = Math.floor(r() * 3);
          const y = [-0.62, 0.62, 0][k];
          const x = lerp(-1.7, 1.7, r());
          if (k === 2 && Math.floor((x + 4) / 0.2) % 2) return [x, -0.62, 0.035];
          return [x, y, k === 2 ? 0 : 0.035 * r()];
        },
      },
      // Crosswalk bars, filled.
      {
        share: 0.17,
        w: 0.85,
        role: ROLE.plain,
        at: (r) => {
          const bar = Math.floor(r() * 7);
          return [lerp(-0.2, 0.2, r()), -0.57 + bar * 0.19 + r() * 0.1, 0];
        },
      },
      // A car held back at the stop line, as scan lines.
      {
        share: 0.08,
        w: 0.7,
        role: ROLE.plain,
        at: (r) => {
          const z = Math.floor(r() * 9) * 0.017 + 0.02;
          const l = 0.46;
          const w = 0.2;
          const cx = -0.92;
          const cy = -0.3;
          if (z > 0.13 && r() < 0.6) return [cx - 0.03 + (r() - 0.5) * 0.24, cy + (r() - 0.5) * w, 0.17];
          if (r() < 0.5) return [cx + l / 2, cy + (r() - 0.5) * w, Math.min(z, 0.13)];
          return [cx + (r() - 0.5) * l, cy + (r() < 0.5 ? -w / 2 : w / 2), Math.min(z, 0.13)];
        },
      },
      // Nested envelopes: latitude rings and meridians on three domes. They build outward as the reader stays.
      {
        share: 0.3,
        w: (p) => 0.62 - 0.12 * (Math.hypot(p[0] - center[0], p[1] - center[1], p[2]) / 0.9),
        role: ROLE.sweep,
        at: (r) => {
          const s = shells[Math.floor(r() * r() * 3.4) % 3];
          const merid = r() < 0.35;
          const lat = merid ? r() * (Math.PI / 2) : (Math.floor(r() * 6) / 6) * (Math.PI / 2);
          const lon = merid ? Math.floor(r() * 16) * (TAU / 16) : r() * TAU;
          return [
            center[0] + Math.cos(lat) * Math.cos(lon) * s,
            center[1] + Math.cos(lat) * Math.sin(lon) * s,
            Math.sin(lat) * s * 0.78,
          ];
        },
      },
      // The person, in paint.
      { share: 0.14, w: 1, role: ROLE.key, at: (r) => bodyPoint(r) },
    ],
    37,
  );
}

/* ---------- 4. Decision support: a corridor across terrain, its risk resolving into one segment ---------- */

const terrain = (x: number, y: number) =>
  0.16 * Math.sin(x * 1.7 + 0.6) * Math.cos(y * 1.9 - 0.4) + 0.07 * Math.sin(x * 3.8 + y * 2.3) + 0.12;
const corridorY = (x: number) => 0.32 * Math.sin(x * 1.25 + 0.3) - 0.08;
/** Crash risk along the corridor, peaking on one segment. */
const risk = (x: number) =>
  0.1 + 0.07 * Math.sin(x * 5.1 + 1) ** 2 + 0.12 * Math.exp(-(((x + 0.95) / 0.16) ** 2)) + 0.44 * Math.exp(-(((x - 0.62) / 0.13) ** 2));
const SEGMENT: [number, number] = [0.44, 0.8];

function corridorForm(n: number) {
  return build(
    n,
    [
      // Terrain as survey lines across y, like a scanned contour sheet.
      {
        share: 0.5,
        w: (p) => 0.26 + p[2] * 0.9,
        role: ROLE.plain,
        at: (r) => {
          const y = -1 + Math.floor(r() * 30) / 14.5;
          const x = lerp(-1.75, 1.75, r());
          return [x, y, terrain(x, y)];
        },
      },
      // The corridor's two edges, on the ground.
      {
        share: 0.12,
        w: 0.95,
        role: ROLE.plain,
        at: (r) => {
          const x = lerp(-1.75, 1.75, r());
          const y = corridorY(x) + (r() < 0.5 ? -0.05 : 0.05);
          return [x, y, terrain(x, y) + 0.005];
        },
      },
      // Risk along the corridor: thin columns from the road up to the risk value. Off the key segment they
      // recede as the reader stays, leaving the one segment that needs work.
      {
        share: 0.22,
        w: 0.6,
        role: ROLE.recede,
        at: (r) => {
          for (let t = 0; t < 8; t++) {
            const x = -1.7 + Math.floor(r() * 120) * (3.4 / 120);
            if (x > SEGMENT[0] && x < SEGMENT[1]) continue;
            const y = corridorY(x);
            const z0 = terrain(x, y);
            return [x, y, z0 + r() * risk(x)];
          }
          return [-1.7, corridorY(-1.7), 0.1];
        },
      },
      {
        share: 0.16,
        w: 1,
        role: ROLE.key,
        at: (r) => {
          const x = SEGMENT[0] + Math.floor(r() * 14) * ((SEGMENT[1] - SEGMENT[0]) / 13);
          const y = corridorY(x);
          const z0 = terrain(x, y);
          // Columns, plus the segment drawn on the road itself.
          if (r() < 0.3) {
            const xs = lerp(SEGMENT[0], SEGMENT[1], r());
            const ys = corridorY(xs) + (r() - 0.5) * 0.1;
            return [xs, ys, terrain(xs, ys) + 0.008];
          }
          return [x, y, z0 + r() * risk(x)];
        },
      },
    ],
    53,
  );
}

/** Builds all four forms with `n` points each. */
export function buildForms(n: number): MorphCloud {
  const forms = [networkForm(n), lidarForm(n), safeSystemForm(n), corridorForm(n)];
  const pos = forms.map((f) => {
    const a = new Float32Array(n * 3);
    f.forEach((q, i) => a.set(q.p, i * 3));
    return a;
  });
  const weight = new Float32Array(n * 4);
  const role = new Float32Array(n * 4);
  forms.forEach((f, k) =>
    f.forEach((q, i) => {
      weight[i * 4 + k] = q.w;
      role[i * 4 + k] = q.role;
    }),
  );
  const r = mulberry(97);
  const seed = new Float32Array(n);
  for (let i = 0; i < n; i++) seed[i] = r();
  return { count: n, pos, weight, role, seed };
}
