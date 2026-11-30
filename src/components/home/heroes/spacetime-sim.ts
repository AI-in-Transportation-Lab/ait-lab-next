import { rng } from "./rng";

/**
 * A single-carriageway freeway segment simulated with the Intelligent Driver Model (Treiber, Hennecke and
 * Helbing, 2000). Plain arrays, fixed capacity, no allocation per step.
 *
 * Positions are metres along the road. The drawn chart spans 0 to `length`; below 0 is the approach (the
 * hero's run-out), where every vehicle cruises at the same speed so its line is straight. Near the top
 * (downstream) a short section with longer following gaps acts as a bottleneck: when the inflow drifts above
 * what it can pass, stop-and-go waves form there and travel back upstream. Incidents (a click) cap the speed
 * in a short zone for a few seconds.
 *
 * Every vehicle has a slot (its row in the history texture). Slots are reused once a vehicle leaves the top.
 */

/** Vehicle length (m), jam gap (m), comfortable acceleration and deceleration (m/s^2). */
const LEN = 5;
const S0 = 2;
const A = 0.6;
const B = 1.6;
/** Hard braking limit (m/s^2). */
const MAX_DECEL = 9;
/** Approach speed (m/s), about 60 mph. */
export const V_IN = 27;
/** Speed inside an incident zone (m/s), its half length (m) and duration (s). */
const V_INCIDENT = 2.5;
const INCIDENT_HALF = 45;
export const INCIDENT_TIME = 22;
const MAX_INCIDENTS = 4;

export type TrafficConfig = {
  lanes: number;
  slotsPerLane: number;
  /** Drawn length of road (m). */
  length: number;
  /** Approach below the chart (m). */
  runout: number;
  /** Mean inflow per lane (vehicles per hour). */
  flow: number;
  seed: number;
};

export class Traffic {
  readonly lanes: number;
  readonly slots: number;
  readonly perLane: number;
  readonly length: number;
  readonly runout: number;
  readonly flow: number;
  time = 0;

  pos: Float32Array;
  vel: Float32Array;
  v0: Float32Array;
  hw: Float32Array;
  seed: Float32Array;
  lane: Uint8Array;
  alive: Uint8Array;
  private acc: Float32Array;

  /** Per lane: slot ids from front (downstream) to back, as a ring. */
  private order: Int32Array;
  private front: Int32Array;
  private count: Int32Array;
  private nextSpawn: Float32Array;
  /** Per lane: the lowest slow vehicle on the chart (m), and the inflow factor it sets. */
  private tail: Float32Array;
  private governor: Float32Array;
  /** Highest slot index ever used, plus one: the renderer draws only this many rows. */
  used = 0;

  private incidents = new Float32Array(MAX_INCIDENTS * 3);
  private incidentNext = 0;
  private bottleneck: [number, number];
  private random: () => number;

  constructor(c: TrafficConfig) {
    this.lanes = c.lanes;
    this.perLane = c.slotsPerLane;
    this.slots = c.lanes * c.slotsPerLane;
    this.length = c.length;
    this.runout = c.runout;
    this.flow = c.flow;
    const n = this.slots;
    this.pos = new Float32Array(n);
    this.vel = new Float32Array(n);
    this.v0 = new Float32Array(n);
    this.hw = new Float32Array(n);
    this.seed = new Float32Array(n);
    this.lane = new Uint8Array(n);
    this.alive = new Uint8Array(n);
    this.acc = new Float32Array(n);
    this.order = new Int32Array(n);
    this.front = new Int32Array(c.lanes);
    this.count = new Int32Array(c.lanes);
    this.nextSpawn = new Float32Array(c.lanes);
    this.tail = new Float32Array(c.lanes).fill(c.length);
    this.governor = new Float32Array(c.lanes).fill(1);
    this.bottleneck = [c.length * 0.78, c.length * 0.88];
    this.random = rng(c.seed);
    for (let i = 0; i < MAX_INCIDENTS; i++) this.incidents[i * 3 + 1] = -1;
    for (let l = 0; l < c.lanes; l++) this.nextSpawn[l] = this.random() * 2;
  }

  /**
   * Inflow per lane at time t (veh/s). Slow swells around the bottleneck's capacity, and a governor: while
   * the queue reaches down past the lower part of the chart, fewer cars arrive (as if traffic diverted
   * upstream), so the queue drains and the lower part stays mostly free-flowing. That keeps the waves in
   * the upper half of the chart, where they read best, and lets the run-out stay calm.
   */
  private demand(t: number, l: number) {
    const swell = 1 + 0.07 * Math.sin((t / 610) * Math.PI * 2 + l * 1.7) + 0.04 * Math.sin((t / 230) * Math.PI * 2 + 0.6 + l);
    if (this.tail[l] < this.length * 0.42) this.governor[l] = 0.6;
    else if (this.tail[l] > this.length * 0.72) this.governor[l] = 1.06;
    return (this.flow / 3600) * swell * this.governor[l];
  }

  /** Lowest slow vehicle on the chart across lanes (m); `length` when traffic flows freely. */
  slowTail() {
    let t = this.length;
    for (let l = 0; l < this.lanes; l++) t = Math.min(t, this.tail[l]);
    return t;
  }

  /** Caps speed at `x` (m) for the next few seconds, as a stalled car or a brief incident would. */
  incident(x: number) {
    const i = this.incidentNext * 3;
    this.incidents[i] = x;
    this.incidents[i + 1] = this.time;
    this.incidents[i + 2] = this.time + INCIDENT_TIME;
    this.incidentNext = (this.incidentNext + 1) % MAX_INCIDENTS;
  }

  private spawn(l: number) {
    const base = l * this.perLane;
    let slot = -1;
    for (let k = 0; k < this.perLane; k++) {
      if (!this.alive[base + k]) {
        slot = base + k;
        break;
      }
    }
    if (slot < 0 || this.count[l] >= this.perLane) return false;
    const start = -this.runout - 60;
    let v = V_IN;
    if (this.count[l] > 0) {
      const back = this.order[(this.front[l] + this.count[l] - 1) % this.perLane + base];
      const gap = this.pos[back] - start - LEN;
      // Room to enter at the approach speed, else wait.
      if (gap < S0 + V_IN * 1.2) return false;
      v = Math.min(V_IN, this.vel[back] + 4);
    }
    const r = this.random;
    this.pos[slot] = start;
    this.vel[slot] = v;
    this.v0[slot] = 29 + r() * 5;
    this.hw[slot] = 1.05 + r() * 0.6;
    this.seed[slot] = r();
    this.lane[slot] = l;
    this.alive[slot] = 1;
    this.order[base + ((this.front[l] + this.count[l]) % this.perLane)] = slot;
    this.count[l]++;
    if (slot + 1 > this.used) this.used = slot + 1;
    return true;
  }

  step(h: number) {
    const t = this.time;
    const L = this.length;
    const [b0, b1] = this.bottleneck;
    const r = this.random;
    const inc = this.incidents;
    const sqrtAB = 2 * Math.sqrt(A * B);

    for (let l = 0; l < this.lanes; l++) {
      // Leave at the top.
      const base = l * this.perLane;
      while (this.count[l] > 0) {
        const f = this.order[base + this.front[l]];
        if (this.pos[f] < L + 260) break;
        this.alive[f] = 0;
        this.front[l] = (this.front[l] + 1) % this.perLane;
        this.count[l]--;
      }
      // Enter at the bottom.
      if (t >= this.nextSpawn[l]) {
        if (this.spawn(l)) {
          const mean = 1 / this.demand(t, l);
          // Headways scatter around the mean, never closer than 1.2 s.
          this.nextSpawn[l] = t + Math.max(1.2, mean * (0.45 + r() * 1.1));
        } else this.nextSpawn[l] = t + 0.3;
      }

      // Accelerations, front to back.
      let lead = -1;
      let tail = L;
      for (let k = 0; k < this.count[l]; k++) {
        const i = this.order[base + ((this.front[l] + k) % this.perLane)];
        const x = this.pos[i];
        const v = this.vel[i];
        let v0 = this.v0[i];
        let T = this.hw[i];
        let noise = 0;
        if (x < 0) {
          // The approach: everyone holds the same speed.
          v0 = V_IN;
        } else {
          if (x > b0 && x < b1) T *= 1.42;
          noise = (r() - 0.5) * 0.9;
          for (let j = 0; j < MAX_INCIDENTS; j++) {
            const c = j * 3;
            if (t >= inc[c + 1] && t < inc[c + 2] && Math.abs(x - inc[c]) < INCIDENT_HALF) v0 = Math.min(v0, V_INCIDENT);
          }
        }
        const vr = v / v0;
        const vr2 = vr * vr;
        let a = A * (1 - vr2 * vr2);
        if (lead >= 0) {
          const s = Math.max(0.1, this.pos[lead] - x - LEN);
          const dv = v - this.vel[lead];
          const ss = S0 + Math.max(0, v * T + (v * dv) / sqrtAB);
          a -= A * (ss / s) * (ss / s);
        }
        if (v < 9 && x > 0 && x < tail) tail = x;
        a += noise;
        this.acc[i] = Math.max(-MAX_DECEL, a);
        lead = i;
      }
      this.tail[l] = tail;
    }

    // Move (ballistic, no reversing).
    for (let i = 0; i < this.used; i++) {
      if (!this.alive[i]) continue;
      const v = this.vel[i];
      const a = this.acc[i];
      let nv = v + a * h;
      if (nv < 0) {
        this.pos[i] += a < 0 ? -(v * v) / (2 * a) : 0;
        nv = 0;
      } else this.pos[i] += v * h + 0.5 * a * h * h;
      this.vel[i] = nv;
    }
    this.time = t + h;
  }

  /**
   * Writes every slot as (position, speed, seed, lane) into `out` at `offset`; empty slots get position
   * -1e9. `ahead` (s) carries positions forward at their current speed, for a frame between steps.
   */
  record(out: Float32Array, offset: number, slots: number, ahead: number) {
    for (let i = 0; i < slots; i++) {
      const o = offset + i * 4;
      if (this.alive[i]) {
        out[o] = this.pos[i] + this.vel[i] * ahead;
        out[o + 1] = this.vel[i];
        out[o + 2] = this.seed[i];
        out[o + 3] = this.lane[i];
      } else {
        out[o] = -1e9;
        out[o + 1] = 0;
        out[o + 2] = 0;
        out[o + 3] = 0;
      }
    }
  }
}
