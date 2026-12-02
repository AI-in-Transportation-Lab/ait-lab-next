/*
 * Highway traffic for the hero. Each car lives in a ring coordinate `u` that always grows in its
 * direction of travel and is measured from the camera:
 *   same direction as the camera (-z): z = camZ + BACK - u   (enters from behind, recedes into the fog)
 *   oncoming (+z):                     z = camZ - FRONT + u  (enters from inside the far fog, passes the camera)
 * A car is only recycled once it is off screen: past the far fog (same direction) or behind the camera
 * (oncoming). Nothing scales, fades or pops. Cars follow the car ahead in their lane: they slow down as
 * the gap closes and keep a time headway, so they never overlap.
 */

export const FRONT = 400; // meters ahead of the camera, inside the fog
export const BACK = 45; // meters behind the camera, out of frame
export const WINDOW = FRONT + BACK;
const LOST = 260; // a car this far outside the window (camera moved a lot) is moved to the other end

export type LaneSpec = {
  x: number;
  dir: 1 | -1;
  speed: number;
  /** Share of the main lane's cars, default 1. */
  density?: number;
  /** Multiplier for the weight of heavy vehicles in this lane, default 1. */
  truck?: number;
};

export type SimCar = {
  id: number;
  lane: number;
  type: number;
  len: number;
  v0: number;
  v: number;
  u: number;
  phase: number;
  freq: number;
};

export function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createTraffic(
  lanes: LaneSpec[],
  perLane: number,
  lengths: number[],
  weights: number[],
  heavy: boolean[] = [],
  seed = 2024,
): SimCar[] {
  const rnd = mulberry32(seed);
  const cars: SimCar[] = [];
  lanes.forEach((lane, li) => {
    const w = weights.map((x, k) => x * (heavy[k] ? (lane.truck ?? 1) : 1));
    const total = w.reduce((a, b) => a + b, 0);
    const n = Math.max(1, Math.round(perLane * (lane.density ?? 1)));
    const span = WINDOW + 40;
    const gap = span / n;
    for (let i = 0; i < n; i++) {
      let r = rnd() * total;
      let type = 0;
      for (let k = 0; k < w.length; k++) {
        r -= w[k];
        if (r <= 0) {
          type = k;
          break;
        }
      }
      const v0 = lane.speed * (0.94 + rnd() * 0.12);
      cars.push({
        id: cars.length,
        lane: li,
        type,
        len: lengths[type],
        v0,
        v: v0,
        u: -40 + (i + 0.5) * gap + (rnd() - 0.5) * gap * 0.35,
        phase: rnd() * 6.28,
        freq: 0.2 + rnd() * 0.3,
      });
    }
  });
  return cars;
}

/**
 * Advances every car by dt seconds. `camFwd` is how far the camera moved forward (toward -z) this
 * frame, so a car's position in the world stays continuous when the camera dollies.
 */
export function stepTraffic(cars: SimCar[], lanes: LaneSpec[], dt: number, camFwd: number, rnd: () => number) {
  if (dt <= 0 && camFwd === 0) return;
  lanes.forEach((lane, li) => {
    const inLane = cars.filter((c) => c.lane === li).sort((a, b) => a.u - b.u);
    for (let i = 0; i < inLane.length; i++) {
      const c = inLane[i];
      const lead = inLane[i + 1];
      let target = c.v0;
      if (lead) {
        const gap = lead.u - c.u - (lead.len + c.len) / 2;
        const desired = 8 + c.v * 1.25; // minimum gap plus a time headway of 1.25 s
        if (gap < desired) {
          const k = Math.max(0, (gap - 6) / (desired - 6));
          target = Math.min(c.v0, lead.v * (0.55 + 0.45 * k) + (k > 0 ? 0 : -4));
          target = Math.max(0, target);
        }
      }
      const a = Math.max(-6, Math.min(2.2, (target - c.v) * 1.1));
      c.v = Math.max(0, c.v + a * dt);
      c.u += c.v * dt + (lane.dir < 0 ? -camFwd : camFwd);
    }
    // Recycle only when off screen.
    for (const c of inLane) {
      if (c.u > WINDOW) {
        const others = inLane.filter((o) => o !== c);
        const minU = others.length ? Math.min(...others.map((o) => o.u)) : 0;
        c.u = Math.min(-8 - rnd() * 16, minU - (42 + rnd() * 30));
        c.v = Math.min(c.v0, others.length ? c.v : c.v0);
      } else if (c.u < -LOST) {
        const cand = WINDOW - 12 - rnd() * 24;
        if (!inLane.some((o) => o !== c && Math.abs(o.u - cand) < 45)) c.u = cand;
      }
    }
  });
}

/** World z of a car for the current camera z. */
export function carZ(c: SimCar, lane: LaneSpec, camZ: number) {
  return lane.dir < 0 ? camZ + BACK - c.u : camZ - FRONT + c.u;
}
