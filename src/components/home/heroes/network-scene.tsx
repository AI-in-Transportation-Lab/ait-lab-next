"use client";

import { useCallback } from "react";
import { CanvasStage, type Palette, type Pointer, type Scene } from "./canvas-stage";
import { rng } from "./rng";

type Pt = { x: number; y: number };
type Corridor = {
  /** Control points in a 0 to 1 box. */
  ctrl: Pt[];
  kind: "freeway" | "arterial" | "local";
  closed?: boolean;
  pts: Pt[];
  /** Cumulative length at each point. */
  acc: number[];
  len: number;
};
type Junction = { x: number; y: number; roads: number[]; flash: number; lit: number };
type Car = { road: number; s: number; dir: 1 | -1; v: number };

const C = (ctrl: [number, number][], kind: Corridor["kind"], closed = false): Corridor => ({
  ctrl: ctrl.map(([x, y]) => ({ x, y })),
  kind,
  closed,
  pts: [],
  acc: [],
  len: 0,
});

/** An abstract map: freeways, arterials and a loop, with local streets as hairlines. Not a real place. */
const ROADS: Corridor[] = [
  C([[-0.1, 0.92], [0.22, 0.7], [0.5, 0.52], [0.78, 0.3], [1.1, 0.08]], "freeway"),
  C([[-0.1, 0.3], [0.3, 0.34], [0.62, 0.4], [1.1, 0.36]], "freeway"),
  C([[0.2, -0.1], [0.24, 0.3], [0.32, 0.66], [0.27, 1.1]], "arterial"),
  C([[0.64, -0.1], [0.6, 0.28], [0.68, 0.62], [0.64, 1.1]], "arterial"),
  C([[-0.1, 0.74], [0.36, 0.8], [0.72, 0.72], [1.1, 0.8]], "arterial"),
  C([[0.9, -0.1], [0.88, 0.44], [0.93, 1.1]], "arterial"),
  C(
    Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return [0.5 + Math.cos(a) * 0.2, 0.54 + Math.sin(a) * 0.24] as [number, number];
    }),
    "arterial",
    true,
  ),
  C([[0.05, 0.12], [0.12, 0.5]], "local"),
  C([[0.42, 0.06], [0.46, 0.22], [0.4, 0.4]], "local"),
  C([[0.74, 0.08], [0.82, 0.18]], "local"),
  C([[0.76, 0.5], [0.98, 0.58]], "local"),
  C([[0.08, 0.56], [0.24, 0.52]], "local"),
  C([[0.44, 0.88], [0.52, 1.02]], "local"),
  C([[0.8, 0.86], [0.78, 1.02]], "local"),
  C([[0.12, 0.2], [0.34, 0.16]], "local"),
];

/** Catmull-Rom through the control points, sampled every few px. */
function sample(ctrl: Pt[], closed: boolean, map: (p: Pt) => Pt): Pt[] {
  const P = ctrl.map(map);
  const n = P.length;
  const get = (i: number) => (closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]);
  const out: Pt[] = [];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const steps = Math.max(4, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / 6));
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  out.push(closed ? { ...out[0] } : get(n - 1));
  return out;
}

function at(r: Corridor, s: number): { x: number; y: number; nx: number; ny: number } {
  let lo = 0;
  let hi = r.acc.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (r.acc[mid] <= s) lo = mid;
    else hi = mid;
  }
  const a = r.pts[lo], b = r.pts[hi];
  const seg = r.acc[hi] - r.acc[lo] || 1;
  const t = (s - r.acc[lo]) / seg;
  const dx = (b.x - a.x) / seg, dy = (b.y - a.y) / seg;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, nx: -dy, ny: dx };
}

function intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const den = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / den;
  const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t } : null;
}

const REACH = 80;

/**
 * Corridors carry a steady flow of vehicles in both directions. Each junction blinks faintly as traffic
 * crosses it. Near the pointer, the closest junction lights up with every corridor through it, and the
 * vehicles on those corridors turn sign yellow.
 */
function createNetwork(): Scene {
  const rand = rng(35);
  const roads = ROADS.map((r) => ({ ...r }));
  let junctions: Junction[] = [];
  let cars: Car[] = [];
  let hovered = -1;
  let w = 0;
  let h = 0;

  return {
    warmup: 6,
    resize(width, height) {
      w = width;
      h = height;
      const top = Math.min(90, h * 0.1);
      const map = (p: Pt) => ({ x: p.x * w, y: top + p.y * (h - top) });
      for (const r of roads) {
        r.pts = sample(r.ctrl, !!r.closed, map);
        r.acc = [0];
        for (let i = 1; i < r.pts.length; i++)
          r.acc.push(r.acc[i - 1] + Math.hypot(r.pts[i].x - r.pts[i - 1].x, r.pts[i].y - r.pts[i - 1].y));
        r.len = r.acc[r.acc.length - 1];
      }
      // Junctions where two main roads cross, merged when closer than 14px.
      junctions = [];
      for (let i = 0; i < roads.length; i++) {
        for (let j = i + 1; j < roads.length; j++) {
          if (roads[i].kind === "local" || roads[j].kind === "local") continue;
          const A = roads[i].pts, B = roads[j].pts;
          for (let a = 0; a < A.length - 1; a++) {
            for (let b = 0; b < B.length - 1; b++) {
              const p = intersect(A[a], A[a + 1], B[b], B[b + 1]);
              if (!p || p.x < 0 || p.x > w || p.y < 0 || p.y > h) continue;
              const near = junctions.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < 14);
              if (near) {
                if (!near.roads.includes(i)) near.roads.push(i);
                if (!near.roads.includes(j)) near.roads.push(j);
              } else junctions.push({ x: p.x, y: p.y, roads: [i, j], flash: 0, lit: 0 });
            }
          }
        }
      }
      // Traffic in proportion to road length and class.
      cars = [];
      roads.forEach((r, i) => {
        if (r.kind === "local") return;
        const every = r.kind === "freeway" ? 26 : 44;
        const n = Math.floor(r.len / every);
        for (let k = 0; k < n; k++) {
          const dir: 1 | -1 = r.closed ? 1 : k % 2 ? 1 : -1;
          const base = r.kind === "freeway" ? 46 : 28;
          cars.push({ road: i, s: rand() * r.len, dir, v: base * (0.75 + rand() * 0.5) });
        }
      });
    },
    step(dt, p: Pointer) {
      for (const c of cars) {
        const r = roads[c.road];
        c.s += c.v * c.dir * dt;
        if (c.s > r.len) c.s -= r.len;
        if (c.s < 0) c.s += r.len;
      }
      for (const j of junctions) {
        j.flash *= Math.exp(-dt * 3);
      }
      // A junction blinks when a car is on it.
      for (const c of cars) {
        const q = at(roads[c.road], c.s);
        for (const j of junctions) {
          if (Math.abs(j.x - q.x) < 5 && Math.abs(j.y - q.y) < 5) j.flash = 1;
        }
      }
      hovered = -1;
      if (p.presence > 0.02) {
        let best = REACH;
        junctions.forEach((j, i) => {
          const d = Math.hypot(j.x - p.x, j.y - p.y);
          if (d < best) {
            best = d;
            hovered = i;
          }
        });
      }
      junctions.forEach((j, i) => {
        j.lit += ((i === hovered ? 1 : 0) - j.lit) * (1 - Math.exp(-dt * 8));
      });
    },
    draw(ctx, c: Palette) {
      const accent = c.dark ? c.paint : c.paintInk;
      const line = (r: Corridor) => {
        ctx.beginPath();
        r.pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      };
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      // Local streets.
      ctx.strokeStyle = c.line;
      ctx.lineWidth = 1;
      for (const r of roads) {
        if (r.kind !== "local") continue;
        line(r);
        ctx.stroke();
      }

      // Road beds, then centerlines.
      for (const r of roads) {
        if (r.kind === "local") continue;
        line(r);
        ctx.strokeStyle = c.line;
        ctx.lineWidth = r.kind === "freeway" ? 14 : 8;
        ctx.stroke();
      }
      ctx.setLineDash([7, 9]);
      ctx.lineCap = "butt";
      ctx.lineWidth = 1;
      ctx.strokeStyle = c.lineStrong;
      ctx.globalAlpha = 0.55;
      for (const r of roads) {
        if (r.kind === "local") continue;
        line(r);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      // Corridors through the lit junction.
      const lit = new Map<number, number>();
      for (const j of junctions) if (j.lit > 0.02) for (const r of j.roads) lit.set(r, Math.max(lit.get(r) ?? 0, j.lit));
      for (const [i, a] of lit) {
        const r = roads[i];
        line(r);
        ctx.globalAlpha = 0.5 * a;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Vehicles, offset to their side of the road.
      for (const car of cars) {
        const r = roads[car.road];
        const q = at(r, car.s);
        const off = (r.kind === "freeway" ? 3.5 : 2) * car.dir;
        const x = q.x + q.nx * off, y = q.y + q.ny * off;
        if (x < -4 || x > w + 4 || y < -4 || y > h + 4) continue;
        const a = lit.get(car.road) ?? 0;
        ctx.fillStyle = a > 0.3 ? accent : car.dir > 0 ? c.ink2 : c.ink3;
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      }

      // Junctions.
      for (const j of junctions) {
        const s = 5 + j.lit * 4;
        ctx.fillStyle = c.bg;
        ctx.fillRect(j.x - s / 2, j.y - s / 2, s, s);
        if (j.flash > 0.05 || j.lit > 0.02) {
          ctx.globalAlpha = Math.max(j.flash * 0.45, j.lit);
          ctx.fillStyle = c.paint;
          ctx.fillRect(j.x - s / 2, j.y - s / 2, s, s);
          ctx.globalAlpha = 1;
        }
        ctx.strokeStyle = j.lit > 0.3 ? accent : c.lineStrong;
        ctx.lineWidth = 1.25;
        ctx.strokeRect(j.x - s / 2, j.y - s / 2, s, s);
        if (j.lit > 0.02) {
          ctx.globalAlpha = j.lit;
          ctx.setLineDash([3, 4]);
          ctx.strokeStyle = accent;
          ctx.beginPath();
          ctx.arc(j.x, j.y, 16 + 4 * j.lit, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        }
      }
    },
  };
}

export default function NetworkScene() {
  const create = useCallback(() => createNetwork(), []);
  return <CanvasStage create={create} />;
}
