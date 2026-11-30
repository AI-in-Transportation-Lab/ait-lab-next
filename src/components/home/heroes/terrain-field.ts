/*
 * The terrain hero's ground: a procedural road network (a city grid that thins out into farm roads, a
 * diagonal avenue, a freeway with interchanges, wandering rural highways, a railway and a river) and the
 * illustrative surface drawn over it. The surface is built from the network alone: mass at junctions,
 * along the busy roads, at sharp curves and at crossings, blurred at two scales. It is an illustration of
 * where crash risk tends to concentrate, not a measurement of anything, and the hero says so.
 *
 * Everything is seeded (rng.ts), so every visit draws the same place.
 */
import { rng } from "./rng";

/** The world spans -HALF..HALF on both axes. The city sits at the origin. */
export const HALF = 3;
/** Height texture size (texels per side). */
export const GRID = 1024;

export const KIND = {
  local: 0,
  arterial: 1,
  freeway: 2,
  ramp: 3,
  highway: 4,
  farm: 5,
  river: 6,
  rail: 7,
} as const;
type Kind = (typeof KIND)[keyof typeof KIND];

/** What the probe calls a road when no named spot is near. */
export const KIND_NAME: Record<number, string> = {
  [KIND.local]: "local street",
  [KIND.arterial]: "urban arterial",
  [KIND.freeway]: "freeway",
  [KIND.ramp]: "freeway ramp",
  [KIND.highway]: "rural two-lane",
  [KIND.farm]: "county road",
  [KIND.river]: "river",
  [KIND.rail]: "rail line",
};

/** Spots the hero pins a label to. */
export type PinKey = "intersection" | "crossing" | "interchange" | "curve" | "twolane" | "rail";

export type Feature = { x: number; y: number; name: string };

export type Terrain = {
  /** Segments, 6 floats each: ax, ay, bx, by, kind, alpha. */
  segs: Float32Array;
  count: number;
  /** GRID by GRID heights, 0 to 1, row-major from (-HALF, -HALF). */
  field: Float32Array;
  /** Named spots, for the probe's readout. */
  features: Feature[];
  pins: Partial<Record<PinKey, { x: number; y: number }>>;
};

type P = [number, number];
type Poly = P[];

/* ---------------------------------------------------------------------------------------------- */
/* Noise                                                                                          */
/* ---------------------------------------------------------------------------------------------- */

function hash2(x: number, y: number, s: number) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, y: number, s: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, s);
  const b = hash2(ix + 1, iy, s);
  const c = hash2(ix, iy + 1, s);
  const d = hash2(ix + 1, iy + 1, s);
  return (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * 2 - 1;
}

function fbm(x: number, y: number, s: number) {
  return noise(x, y, s) * 0.55 + noise(x * 2.1, y * 2.1, s + 1) * 0.28 + noise(x * 4.3, y * 4.3, s + 2) * 0.17;
}

/* ---------------------------------------------------------------------------------------------- */
/* Polylines                                                                                      */
/* ---------------------------------------------------------------------------------------------- */

const STEP = 0.02;

/** Catmull-Rom through the control points, sampled about every `step`. */
function spline(ctrl: Poly, step = STEP): Poly {
  const out: Poly = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)];
    const p1 = ctrl[i];
    const p2 = ctrl[i + 1];
    const p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(ctrl[ctrl.length - 1]);
  return out;
}

/** A straight run from a to b, cut into steps and passed through `warp`. */
function straight(a: P, b: P, warp: (p: P) => P): Poly {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP));
  const out: Poly = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    out.push(warp([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]));
  }
  return out;
}

/** The polyline shifted sideways by d (positive to the left of travel). */
function offset(poly: Poly, d: (i: number) => number): Poly {
  return poly.map((p, i) => {
    const a = poly[Math.max(0, i - 1)];
    const b = poly[Math.min(poly.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const o = d(i);
    return [p[0] - (dy / l) * o, p[1] + (dx / l) * o] as P;
  });
}

function quad(a: P, c: P, b: P): Poly {
  const n = Math.max(3, Math.ceil((Math.hypot(c[0] - a[0], c[1] - a[1]) + Math.hypot(b[0] - c[0], b[1] - c[1])) / STEP));
  const out: Poly = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const u = 1 - t;
    out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
  }
  return out;
}

/** Crossing points of two polylines (bounding boxes first, so most pairs cost nothing). */
function crossings(a: Poly, b: Poly, out: P[]) {
  const box = (p: Poly) => {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const q of p) {
      x0 = Math.min(x0, q[0]);
      y0 = Math.min(y0, q[1]);
      x1 = Math.max(x1, q[0]);
      y1 = Math.max(y1, q[1]);
    }
    return [x0, y0, x1, y1];
  };
  const ba = box(a);
  const bb = box(b);
  if (ba[0] > bb[2] || bb[0] > ba[2] || ba[1] > bb[3] || bb[1] > ba[3]) return;
  for (let i = 0; i < a.length - 1; i++) {
    const p = a[i];
    const r0 = a[i + 1][0] - p[0];
    const r1 = a[i + 1][1] - p[1];
    const sx0 = Math.min(p[0], a[i + 1][0]);
    const sx1 = Math.max(p[0], a[i + 1][0]);
    const sy0 = Math.min(p[1], a[i + 1][1]);
    const sy1 = Math.max(p[1], a[i + 1][1]);
    if (sx1 < bb[0] || sx0 > bb[2] || sy1 < bb[1] || sy0 > bb[3]) continue;
    for (let j = 0; j < b.length - 1; j++) {
      const q = b[j];
      const s0 = b[j + 1][0] - q[0];
      const s1 = b[j + 1][1] - q[1];
      const den = r0 * s1 - r1 * s0;
      if (Math.abs(den) < 1e-9) continue;
      const qx = q[0] - p[0];
      const qy = q[1] - p[1];
      const t = (qx * s1 - qy * s0) / den;
      const u = (qx * r1 - qy * r0) / den;
      if (t >= 0 && t < 1 && u >= 0 && u < 1) out.push([p[0] + r0 * t, p[1] + r1 * t]);
    }
  }
}

/* ---------------------------------------------------------------------------------------------- */
/* Build                                                                                          */
/* ---------------------------------------------------------------------------------------------- */

export function buildTerrain(seed = 20261129): Terrain {
  const rand = rng(seed);
  const segs: number[] = [];
  const features: Feature[] = [];
  const pins: Terrain["pins"] = {};
  /** Risk mass: point impulses (x, y, w) for the tight and the broad blur. */
  const tight: number[] = [];
  const broad: number[] = [];
  const inside = (p: P) => Math.abs(p[0]) <= HALF && Math.abs(p[1]) <= HALF;

  const draw = (poly: Poly, kind: Kind, alpha = 1) => {
    for (let i = 0; i < poly.length - 1; i++) {
      const a = poly[i];
      const b = poly[i + 1];
      if (!inside(a) && !inside(b)) continue;
      segs.push(a[0], a[1], b[0], b[1], kind, alpha);
    }
  };
  /** Mass along a road: busy roads carry risk along their length, not only at their junctions. */
  const along = (poly: Poly, w: number, wb = w) => {
    for (let i = 0; i < poly.length; i += 2) {
      const p = poly[i];
      if (!inside(p)) continue;
      tight.push(p[0], p[1], w);
      broad.push(p[0], p[1], wb);
    }
  };
  const spot = (p: P, w: number, name?: string, wb = w * 0.6) => {
    tight.push(p[0], p[1], w);
    broad.push(p[0], p[1], wb);
    if (name) features.push({ x: p[0], y: p[1], name });
  };

  // The city's edge wanders, so the grid does not end in a circle.
  const cityR = (p: P) => 1.18 + 0.32 * fbm(Math.atan2(p[1], p[0]) * 0.9 + 3, 0.5, 11);
  const warp = (p: P): P => [p[0] + 0.018 * noise(p[0] * 1.7, p[1] * 1.7, 5), p[1] + 0.018 * noise(p[0] * 1.7 + 9, p[1] * 1.7, 6)];

  /* ---- City grid -------------------------------------------------------------------------- */
  const PHI = 0.17;
  const cs = Math.cos(PHI);
  const sn = Math.sin(PHI);
  const toW = (u: number, v: number): P => [u * cs - v * sn, u * sn + v * cs];
  const NI = 15;
  const S = 0.104;
  const isArt = (i: number) => i % 4 === 0;
  // Offsets of the lines that run along u (fixed v) and along v (fixed u). Arterials keep their spacing.
  const ov: number[] = [];
  const ou: number[] = [];
  for (let i = -NI; i <= NI; i++) {
    ov.push(i * S + (isArt(i) ? 0 : (rand() - 0.5) * 0.026));
    ou.push(i * S + (isArt(i) ? 0 : (rand() - 0.5) * 0.026));
  }
  const n = ov.length;
  // Pieces: hp[i][j] is line v = ov[i] between u = ou[j] and ou[j+1]; vp[j][i] is line u = ou[j] between
  // v = ov[i] and ov[i+1]. A piece is a block face; dropped pieces make the grid ragged toward the edge.
  const keepPiece = (art: boolean, mid: P) => {
    const r = Math.hypot(mid[0], mid[1]) / cityR(mid);
    if (art) return r < 1.32;
    if (r > 1.02) return false;
    const p = r < 0.5 ? 0.96 : 0.96 - (r - 0.5) * 1.55;
    return rand() < p;
  };
  const hp: boolean[][] = [];
  const vp: boolean[][] = [];
  for (let i = 0; i < n; i++) {
    hp.push([]);
    vp.push([]);
    for (let j = 0; j < n - 1; j++) {
      hp[i].push(keepPiece(isArt(i - NI), toW((ou[j] + ou[j + 1]) / 2, ov[i])));
      vp[i].push(keepPiece(isArt(i - NI), toW(ov[i], (ou[j] + ou[j + 1]) / 2)));
    }
  }
  // Each line, drawn as runs of consecutive pieces.
  const gridLines: { poly: Poly; art: boolean }[] = [];
  for (let i = 0; i < n; i++) {
    const art = isArt(i - NI);
    for (const dir of [0, 1]) {
      const pieces = dir === 0 ? hp[i] : vp[i];
      let j = 0;
      while (j < n - 1) {
        if (!pieces[j]) {
          j++;
          continue;
        }
        let k = j;
        while (k < n - 1 && pieces[k]) k++;
        const a = dir === 0 ? toW(ou[j], ov[i]) : toW(ov[i], ou[j]);
        const b = dir === 0 ? toW(ou[k], ov[i]) : toW(ov[i], ou[k]);
        const poly = straight(a, b, warp);
        gridLines.push({ poly, art });
        draw(poly, art ? KIND.arterial : KIND.local);
        along(poly, art ? 0.022 : 0.004, art ? 0.04 : 0.02);
        j = k;
      }
    }
  }
  // Junctions: where three or four block faces meet, or two at a cross of two lines.
  let bestSignal = Infinity;
  let bestCross = Infinity;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const e = j < n - 1 && hp[i][j];
      const w = j > 0 && hp[i][j - 1];
      const nn = i < n - 1 && vp[j][i];
      const s = i > 0 && vp[j][i - 1];
      const deg = +e + +w + +nn + +s;
      if (deg < 3) continue;
      const p = warp(toW(ou[j], ov[i]));
      const r = Math.hypot(p[0], p[1]) / cityR(p);
      const ai = isArt(i - NI) && (e || w);
      const aj = isArt(j - NI) && (nn || s);
      const down = 0.75 + 0.5 * Math.max(0, 1 - r);
      if (ai && aj) {
        spot(p, 1.0 * down * (deg === 4 ? 1 : 0.8), "signalized intersection");
        const d = Math.hypot(p[0] - 0.42, p[1] - 0.05);
        if (deg === 4 && d < bestSignal) {
          bestSignal = d;
          pins.intersection = { x: p[0], y: p[1] };
        }
      } else if (ai || aj) {
        spot(p, 0.2 * down, r < 0.45 ? "pedestrian crossing" : "minor intersection");
        const d = Math.hypot(p[0] + 0.28, p[1] - 0.36);
        if (r < 0.45 && d < bestCross) {
          bestCross = d;
          pins.crossing = { x: p[0], y: p[1] };
        }
      } else spot(p, 0.035 * down);
    }
  }

  /* ---- Diagonal avenue: a pre-grid road cutting across, with skewed junctions --------------- */
  const diag = spline([
    [-2.0, -1.62],
    [-1.1, -0.88],
    [-0.2, -0.12],
    [0.62, 0.52],
    [1.5, 1.12],
    [2.3, 1.62],
  ]);
  draw(diag, KIND.arterial);
  along(diag, 0.025, 0.04);
  {
    const hits: P[] = [];
    for (const g of gridLines) {
      hits.length = 0;
      crossings(diag, g.poly, hits);
      for (const h of hits) spot(h, g.art ? 1.1 : 0.18, g.art ? "skewed intersection" : "minor intersection");
    }
  }

  /* ---- Rural highways: arterials run on past the city and wander, with curves -------------- */
  const highways: Poly[] = [];
  const starts: { p: P; h: number }[] = [];
  for (let i = -12; i <= 12; i += 4) {
    const idx = i + NI;
    // The far end of each arterial run, in both directions, where one exists.
    for (const dir of [0, 1]) {
      const pieces = dir === 0 ? hp[idx] : vp[idx];
      let lo = -1;
      let hi = -1;
      for (let j = 0; j < n - 1; j++)
        if (pieces[j]) {
          if (lo < 0) lo = j;
          hi = j + 1;
        }
      if (lo < 0) continue;
      const a = dir === 0 ? toW(ou[lo], ov[idx]) : toW(ov[idx], ou[lo]);
      const b = dir === 0 ? toW(ou[hi], ov[idx]) : toW(ov[idx], ou[hi]);
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      starts.push({ p: warp(b), h: ang }, { p: warp(a), h: ang + Math.PI });
    }
  }
  // Take a spread of them: every other start, so not every arterial turns into a highway.
  let curveBest = 0;
  let twolaneBest = Infinity;
  starts.forEach((s, si) => {
    if (si % 3 === 1) return;
    let p: P = [s.p[0], s.p[1]];
    let h = s.h;
    const h0 = h;
    const poly: Poly = [p];
    let curve = 0;
    let kappa = 0;
    let curveLen = 0;
    let curveMid: P | null = null;
    for (let k = 0; k < 400 && inside(p); k++) {
      if (curve > 0) {
        h += kappa * STEP;
        curve -= STEP;
        if (!curveMid && curve < curveLen / 2) {
          curveMid = [p[0], p[1]];
          const w = Math.min(0.85, 0.22 + Math.abs(kappa) * 0.09);
          spot(curveMid, w, "horizontal curve", w * 0.4);
          const r = Math.hypot(p[0], p[1]);
          if (r > 1.35 && r < 2.0 && Math.abs(kappa) > curveBest) {
            curveBest = Math.abs(kappa);
            pins.curve = { x: p[0], y: p[1] };
          }
        }
      } else {
        h += (h0 - h) * 0.03 + noise(k * 0.05, si, 21) * 0.01;
        if (k > 6 && rand() < 0.035) {
          kappa = (rand() < 0.5 ? -1 : 1) * (2.2 + rand() * 5.5);
          curveLen = (0.35 + rand() * 0.75) / Math.abs(kappa) + 0.05;
          curve = curveLen;
          curveMid = null;
        }
      }
      p = [p[0] + Math.cos(h) * STEP, p[1] + Math.sin(h) * STEP];
      poly.push(p);
      if (curve <= 0 && k % 10 === 0) {
        const r = Math.hypot(p[0], p[1]);
        const d = Math.abs(r - 1.75);
        if (d < twolaneBest && r > 1.5) {
          twolaneBest = d;
          pins.twolane = { x: p[0], y: p[1] };
        }
      }
    }
    highways.push(poly);
    draw(poly, KIND.highway);
    along(poly, 0.012, 0.02);
  });

  /* ---- Farm roads: a coarse survey grid beyond the city ------------------------------------- */
  const farm: Poly[] = [];
  const FS = 0.46;
  for (const dir of [0, 1]) {
    for (let c = -HALF + 0.2 + rand() * 0.2; c < HALF; c += FS * (0.8 + rand() * 0.45)) {
      for (let t = -HALF; t < HALF; t += FS) {
        const a: P = dir === 0 ? [t, c] : [c, t];
        const b: P = dir === 0 ? [t + FS, c] : [c, t + FS];
        const mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const r = Math.hypot(mid[0], mid[1]) / cityR(mid);
        if (r < 1.12 || rand() > 0.55) continue;
        const poly = straight(a, b, warp);
        farm.push(poly);
        draw(poly, KIND.farm, Math.min(1, (r - 1.12) * 2.5));
      }
    }
  }
  {
    const hits: P[] = [];
    for (const hw of highways)
      for (const f of farm) {
        hits.length = 0;
        crossings(hw, f, hits);
        for (const h of hits) spot(h, 0.24, "rural intersection");
      }
  }

  /* ---- Freeway, with diamond interchanges and one cloverleaf -------------------------------- */
  const fwy = spline([
    [-3.4, -1.95],
    [-2.2, -1.38],
    [-1.05, -1.0],
    [0.15, -0.86],
    [1.2, -0.5],
    [2.05, 0.2],
    [2.6, 1.05],
    [3.4, 1.7],
  ]);
  draw(offset(fwy, () => 0.011), KIND.freeway);
  draw(offset(fwy, () => -0.011), KIND.freeway);
  along(fwy, 0.018, 0.03);
  {
    const roads: { poly: Poly; big: boolean }[] = [
      ...gridLines.filter((g) => g.art).map((g) => ({ poly: g.poly, big: false })),
      { poly: diag, big: false },
      ...highways.map((h) => ({ poly: h, big: true })),
    ];
    const done: P[] = [];
    let clover = false;
    let pinD = Infinity;
    for (const road of roads) {
      const hits: P[] = [];
      crossings(fwy, road.poly, hits);
      for (const x of hits) {
        if (done.some((d) => Math.hypot(d[0] - x[0], d[1] - x[1]) < 0.3)) continue;
        done.push(x);
        // Directions of the freeway and the road at the crossing.
        const near = (poly: Poly) => {
          let bi = 0;
          let bd = Infinity;
          poly.forEach((q, i) => {
            const d = Math.hypot(q[0] - x[0], q[1] - x[1]);
            if (d < bd) {
              bd = d;
              bi = i;
            }
          });
          const a = poly[Math.max(0, bi - 2)];
          const b = poly[Math.min(poly.length - 1, bi + 2)];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as P;
        };
        const f = near(fwy);
        const g = near(road.poly);
        const nrm: P = [-f[1], f[0]];
        const gs = Math.sign(g[0] * nrm[0] + g[1] * nrm[1]) || 1;
        const at = (a: number, s: number, d = 0.011): P => [x[0] + f[0] * a + nrm[0] * s * d, x[1] + f[1] * a + nrm[1] * s * d];
        if (road.big && !clover) {
          // Cloverleaf: a loop in each quadrant, and the outer ramps.
          clover = true;
          for (const a of [-1, 1])
            for (const s of [-1, 1]) {
              const cx = x[0] + f[0] * a * 0.062 + nrm[0] * s * 0.062;
              const cy = x[1] + f[1] * a * 0.062 + nrm[1] * s * 0.062;
              const loop: Poly = [];
              const base = Math.atan2(x[1] - cy, x[0] - cx);
              for (let k = 0; k <= 40; k++) {
                const t = base + 0.55 + (k / 40) * (Math.PI * 2 - 1.1) * (a * s > 0 ? 1 : -1);
                loop.push([cx + Math.cos(t) * 0.045, cy + Math.sin(t) * 0.045]);
              }
              draw(loop, KIND.ramp);
              const rEnd: P = [x[0] + g[0] * gs * s * 0.17, x[1] + g[1] * gs * s * 0.17];
              draw(quad(at(a * 0.2, s), at(a * 0.12, s, 0.12), [rEnd[0] + f[0] * a * 0.03, rEnd[1] + f[1] * a * 0.03]), KIND.ramp);
            }
          spot(x, 1.35, "freeway interchange", 1.0);
        } else {
          for (const a of [-1, 1])
            for (const s of [-1, 1]) {
              const end: P = [x[0] + g[0] * gs * s * 0.055, x[1] + g[1] * gs * s * 0.055];
              draw(quad(at(a * 0.17, s), at(a * 0.07, s, 0.05), end), KIND.ramp);
            }
          spot(x, 1.15, "freeway interchange", 0.8);
          // The ramp terminals are junctions of their own.
          for (const s of [-1, 1]) spot([x[0] + g[0] * gs * s * 0.055, x[1] + g[1] * gs * s * 0.055], 0.5);
        }
        const d = Math.hypot(x[0] - 0.4, x[1] + 0.7);
        if (d < pinD) {
          pinD = d;
          pins.interchange = { x: x[0], y: x[1] };
        }
      }
    }
  }

  /* ---- Railway, with grade crossings ------------------------------------------------------ */
  const rail = spline([
    [-3.4, 0.62],
    [-2.3, 0.4],
    [-1.35, 0.12],
    [-0.55, -0.3],
    [0.2, -0.55],
    [1.0, -1.1],
    [1.9, -1.85],
    [2.9, -2.6],
    [3.4, -3.0],
  ]);
  draw(rail, KIND.rail);
  for (let i = 1; i < rail.length - 1; i += 2) {
    const a = rail[i - 1];
    const b = rail[i + 1];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (-(b[1] - a[1]) / l) * 0.009;
    const ny = ((b[0] - a[0]) / l) * 0.009;
    const p = rail[i];
    draw([[p[0] - nx, p[1] - ny], [p[0] + nx, p[1] + ny]], KIND.rail, 0.8);
  }
  {
    let pinD = Infinity;
    const hits: P[] = [];
    const roads = [...gridLines.map((g) => ({ poly: g.poly, art: g.art })), { poly: diag, art: true }, ...highways.map((h) => ({ poly: h, art: true }))];
    for (const road of roads) {
      hits.length = 0;
      crossings(rail, road.poly, hits);
      for (const h of hits) {
        spot(h, road.art ? 0.7 : 0.3, "rail crossing");
        const d = Math.hypot(h[0] + 0.5, h[1] + 0.25);
        if (road.art && d < pinD) {
          pinD = d;
          pins.rail = { x: h[0], y: h[1] };
        }
      }
    }
  }

  /* ---- River --------------------------------------------------------------------------- */
  const riverCtrl: Poly = [
    [-3.4, -0.2],
    [-2.6, 0.35],
    [-1.9, 0.95],
    [-1.2, 1.22],
    [-0.5, 1.02],
    [0.2, 1.38],
    [0.95, 1.75],
    [1.7, 1.55],
    [2.4, 2.15],
    [3.4, 2.45],
  ];
  const river = spline(riverCtrl).map((p) => [p[0] + 0.05 * noise(p[0] * 3, p[1] * 3, 31), p[1] + 0.05 * noise(p[0] * 3 + 7, p[1] * 3, 32)] as P);
  const width = (i: number) => 0.013 + 0.007 * (noise(i * 0.04, 0, 33) * 0.5 + 0.5);
  draw(offset(river, width), KIND.river);
  draw(offset(river, (i) => -width(i)), KIND.river);
  {
    const hits: P[] = [];
    const roads = [...gridLines.filter((g) => g.art).map((g) => g.poly), diag, ...highways];
    for (const r of roads) {
      hits.length = 0;
      crossings(river, r, hits);
      for (const h of hits) spot(h, 0.25, "bridge");
    }
  }

  // A broad rise over downtown, so the city reads as one massif with peaks on it.
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    broad.push(Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.5);
  }

  const field = buildField(tight, broad);
  return { segs: new Float32Array(segs), count: segs.length / 6, field, features, pins };
}

/* ---------------------------------------------------------------------------------------------- */
/* Field                                                                                          */
/* ---------------------------------------------------------------------------------------------- */

/** Adds impulses bilinearly, so peaks do not snap to texels. */
function splat(out: Float32Array, pts: number[]) {
  const k = GRID / (2 * HALF);
  for (let i = 0; i < pts.length; i += 3) {
    const gx = (pts[i] + HALF) * k - 0.5;
    const gy = (pts[i + 1] + HALF) * k - 0.5;
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    if (ix < 0 || iy < 0 || ix >= GRID - 1 || iy >= GRID - 1) continue;
    const fx = gx - ix;
    const fy = gy - iy;
    const w = pts[i + 2];
    const o = iy * GRID + ix;
    out[o] += w * (1 - fx) * (1 - fy);
    out[o + 1] += w * fx * (1 - fy);
    out[o + GRID] += w * (1 - fx) * fy;
    out[o + GRID + 1] += w * fx * fy;
  }
}

/** Three box passes along rows then columns: close to a gaussian of the given sigma (texels). */
function blur(src: Float32Array, sigma: number) {
  const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  const tmp = new Float32Array(src.length);
  const line = new Float32Array(GRID);
  const pass = (a: Float32Array, b: Float32Array, rows: boolean) => {
    const inv = 1 / (2 * r + 1);
    for (let l = 0; l < GRID; l++) {
      const get = (i: number) => a[rows ? l * GRID + i : i * GRID + l];
      for (let i = 0; i < GRID; i++) line[i] = get(i);
      let acc = 0;
      for (let i = -r; i <= r; i++) acc += line[Math.min(GRID - 1, Math.max(0, i))];
      for (let i = 0; i < GRID; i++) {
        b[rows ? l * GRID + i : i * GRID + l] = acc * inv;
        acc += line[Math.min(GRID - 1, i + r + 1)] - line[Math.max(0, i - r)];
      }
    }
  };
  for (let k = 0; k < 3; k++) {
    pass(src, tmp, true);
    pass(tmp, src, false);
  }
}

function buildField(tight: number[], broad: number[]) {
  const a = new Float32Array(GRID * GRID);
  const b = new Float32Array(GRID * GRID);
  splat(a, tight);
  splat(b, broad);
  const tex = GRID / (2 * HALF);
  blur(a, 0.065 * tex);
  blur(b, 0.24 * tex);
  // Normalize each scale by a high percentile, so a few hot spots do not flatten everything else.
  const pct = (f: Float32Array, q: number) => {
    const s = new Float32Array(f.length / 16);
    for (let i = 0; i < s.length; i++) s[i] = f[i * 16];
    s.sort();
    return s[Math.floor(s.length * q)] || 1;
  };
  const na = 1 / pct(a, 0.997);
  const nb = 1 / pct(b, 0.995);
  const out = a;
  const K = 1.5;
  for (let y = 0; y < GRID; y++) {
    const wy = (y / GRID) * 2 * HALF - HALF;
    for (let x = 0; x < GRID; x++) {
      const i = y * GRID + x;
      const wx = (x / GRID) * 2 * HALF - HALF;
      const v = 0.75 * a[i] * na + 0.45 * b[i] * nb;
      // Soft knee toward 0.94: the top of the range compresses, so peaks keep their rings and never
      // flatten into a plateau at the top level.
      let h = (1 - Math.exp(-K * v)) * 0.94;
      // Rolling ground everywhere, so the countryside has a few quiet contours too.
      h += 0.04 * (fbm(wx * 0.55 + 4, wy * 0.55 - 2, 41) * 0.5 + 0.5);
      out[i] = Math.min(0.985, Math.max(0, h));
    }
  }
  return out;
}

/** Bilinear height at a world point. */
export function sampleField(field: Float32Array, x: number, y: number) {
  const k = GRID / (2 * HALF);
  const gx = Math.min(GRID - 1.001, Math.max(0, (x + HALF) * k - 0.5));
  const gy = Math.min(GRID - 1.001, Math.max(0, (y + HALF) * k - 0.5));
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;
  const o = iy * GRID + ix;
  const top = field[o] * (1 - fx) + field[o + 1] * fx;
  const bot = field[o + GRID] * (1 - fx) + field[o + GRID + 1] * fx;
  return top * (1 - fy) + bot * fy;
}

/**
 * Contour segments of the field at `levels` evenly spaced heights, by marching squares on a coarser
 * sampling (`step` texels). For the still 2D map. Returns flat (ax, ay, bx, by, level) in world units.
 */
export function contours(field: Float32Array, levels: number, step: number) {
  const out: number[] = [];
  const m = Math.floor(GRID / step);
  const cell = (2 * HALF) / m;
  const v = new Float32Array(m * m);
  for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) v[y * m + x] = field[y * step * GRID + x * step] * levels;
  const wx = (x: number) => -HALF + (x + 0.5) * cell;
  for (let y = 0; y < m - 1; y++) {
    for (let x = 0; x < m - 1; x++) {
      const a = v[y * m + x];
      const b = v[y * m + x + 1];
      const c = v[(y + 1) * m + x + 1];
      const d = v[(y + 1) * m + x];
      const lo = Math.ceil(Math.min(a, b, c, d));
      const hi = Math.floor(Math.max(a, b, c, d));
      for (let l = Math.max(1, lo); l <= hi; l++) {
        const pts: number[] = [];
        const edge = (p: number, q: number, x0: number, y0: number, x1: number, y1: number) => {
          if ((p < l) !== (q < l)) {
            const t = (l - p) / (q - p);
            pts.push(wx(x0 + (x1 - x0) * t), wx(y0 + (y1 - y0) * t));
          }
        };
        edge(a, b, x, y, x + 1, y);
        edge(b, c, x + 1, y, x + 1, y + 1);
        edge(c, d, x + 1, y + 1, x, y + 1);
        edge(d, a, x, y + 1, x, y);
        if (pts.length >= 4) out.push(pts[0], pts[1], pts[2], pts[3], l);
        if (pts.length === 8) out.push(pts[4], pts[5], pts[6], pts[7], l);
      }
    }
  }
  return out;
}
