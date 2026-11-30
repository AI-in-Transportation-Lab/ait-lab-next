"use client";

import { useCallback } from "react";
import { CanvasStage, type Palette, type Pointer, type Scene } from "./canvas-stage";
import { isWide, rng } from "./rng";

type Car = { x: number; v: number; v0: number; brake: number };
type Lane = { dir: 1 | -1; offset: number; cars: Car[] };

const LANES_EACH_WAY = 4;
const LANE = 17; // px between lane centers
const MEDIAN = 26; // px between the two carriageways
const SLOW_R = 120; // px radius of the pointer's slow zone
// Car-following (intelligent driver model), in px and seconds.
const S0 = 9; // jam gap
const T = 0.6; // time headway
const AMAX = 38;
const BCOMF = 70;
const LEN = 7;

/**
 * Two carriageways sweep across the frame. Each vehicle follows the one ahead with a standard car-following
 * model, so a single driver tapping the brakes sends a stop-and-go wave back upstream: streaks bunch up and
 * turn sign yellow where traffic is slow. The pointer is a slow zone (a work zone, a crash on the shoulder)
 * and a queue builds behind it.
 */
function createField(): Scene {
  const rand = rng(1935);
  const lanes: Lane[] = [];
  let w = 0;
  let h = 0;
  let span = 0; // ring length: the road wraps off one edge and back on the other
  const margin = 40;
  let center = (x: number) => x;
  let slope = (x: number) => x;

  const laneY = (lane: Lane, x: number) => center(x) + lane.offset;

  return {
    warmup: 12,
    resize(width, height) {
      const first = w === 0;
      const oldSpan = span;
      w = width;
      h = height;
      span = w + margin * 2;
      // The road enters low on the left and rises to the right, with a gentle S.
      // On phones the road runs low, under the words, where the scrim is lightest.
      const wide = isWide();
      const base = wide ? h * 0.64 : h * 0.88;
      const rise = wide ? h * 0.22 : h * 0.1;
      center = (x) => base - (x / w) * rise + Math.sin((x / w) * Math.PI * 1.6 + 0.4) * h * 0.05;
      slope = (x) => (center(x + 1) - center(x - 1)) / 2;
      if (first) {
        for (let k = 0; k < LANES_EACH_WAY * 2; k++) {
          const dir: 1 | -1 = k < LANES_EACH_WAY ? -1 : 1;
          const idx = k < LANES_EACH_WAY ? LANES_EACH_WAY - 1 - k : k - LANES_EACH_WAY;
          const offset = (k < LANES_EACH_WAY ? -1 : 1) * (MEDIAN / 2 + LANE / 2 + idx * LANE);
          // Inside lanes are faster, as on a freeway.
          const v0 = 96 - idx * 9;
          const n = Math.round(span / (54 + idx * 8));
          const cars: Car[] = [];
          for (let i = 0; i < n; i++) {
            const vv = v0 * (0.88 + rand() * 0.24);
            cars.push({ x: (i / n) * span + rand() * 10, v: vv * 0.8, v0: vv, brake: 0 });
          }
          lanes.push({ dir, offset, cars });
        }
      } else if (oldSpan > 0) {
        for (const l of lanes) for (const c of l.cars) c.x = (c.x / oldSpan) * span;
      }
    },
    step(dt, p: Pointer) {
      dt = Math.min(dt, 1 / 30);
      for (const lane of lanes) {
        const cars = lane.cars;
        // Ring order by position along the direction of travel.
        cars.sort((a, b) => a.x - b.x);
        const n = cars.length;
        const acc = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          const c = cars[i];
          const lead = cars[(i + 1) % n];
          let gap = lead.x - c.x - LEN;
          if (i === n - 1) gap += span;
          gap = Math.max(0.5, gap);
          // Screen position, to test the slow zone.
          const sx = lane.dir > 0 ? c.x - margin : w + margin - c.x;
          const sy = laneY(lane, sx);
          const d = Math.hypot(sx - p.x, sy - p.y);
          const zone = d < SLOW_R ? 1 - (1 - d / SLOW_R) * 0.85 * p.presence : 1;
          // Now and then a driver brakes for no reason: the seed of a phantom jam.
          if (c.brake <= 0 && rand() < dt * 0.008) c.brake = 1.4 + rand() * 1.2;
          c.brake = Math.max(0, c.brake - dt);
          const v0 = c.v0 * zone * (c.brake > 0 ? 0.12 : 1);
          const dv = c.v - lead.v;
          const sStar = S0 + Math.max(0, c.v * T + (c.v * dv) / (2 * Math.sqrt(AMAX * BCOMF)));
          acc[i] = AMAX * (1 - Math.pow(c.v / Math.max(1, v0), 4) - (sStar / gap) ** 2);
        }
        for (let i = 0; i < n; i++) {
          const c = cars[i];
          c.v = Math.max(0, c.v + acc[i] * dt);
          c.x += c.v * dt;
          if (c.x >= span) c.x -= span;
        }
      }
    },
    draw(ctx, c: Palette, p) {
      const accent = c.dark ? c.paint : c.paintInk;
      const strokeAlong = (off: number) => {
        ctx.beginPath();
        for (let x = -10; x <= w + 10; x += 8) {
          const y = center(x) + off;
          if (x === -10) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      };
      const half = MEDIAN / 2 + LANES_EACH_WAY * LANE;

      // Pavement edges, lane lines and the yellow median edges.
      ctx.lineWidth = 1;
      ctx.strokeStyle = c.lineStrong;
      ctx.globalAlpha = 0.6;
      strokeAlong(-half);
      strokeAlong(half);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = c.line;
      ctx.setLineDash([10, 16]);
      for (let k = 1; k < LANES_EACH_WAY; k++) {
        strokeAlong(-(MEDIAN / 2 + k * LANE));
        strokeAlong(MEDIAN / 2 + k * LANE);
      }
      ctx.setLineDash([]);
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.55;
      strokeAlong(-MEDIAN / 2);
      strokeAlong(MEDIAN / 2);
      ctx.globalAlpha = 1;

      // Vehicles as streaks: long when fast, short and yellow when crawling.
      ctx.lineCap = "round";
      for (const lane of lanes) {
        for (const car of lane.cars) {
          const sx = lane.dir > 0 ? car.x - margin : w + margin - car.x;
          if (sx < -20 || sx > w + 20) continue;
          const y = laneY(lane, sx);
          const ratio = car.v / car.v0;
          const tail = 3 + car.v * 0.16;
          const k = slope(sx);
          const norm = Math.hypot(1, k);
          const dx = (-lane.dir * tail) / norm;
          const dy = (-lane.dir * tail * k) / norm;
          ctx.beginPath();
          ctx.moveTo(sx, y);
          ctx.lineTo(sx + dx, y + dy);
          if (ratio < 0.45) {
            ctx.strokeStyle = accent;
            ctx.lineWidth = 3.5;
            ctx.globalAlpha = 1;
          } else {
            ctx.strokeStyle = lane.dir > 0 ? c.ink2 : c.ink3;
            ctx.lineWidth = 2.5;
            ctx.globalAlpha = 0.85;
          }
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      ctx.lineCap = "butt";

      // The slow zone.
      if (p.presence > 0.02) {
        ctx.globalAlpha = 0.7 * p.presence;
        ctx.strokeStyle = c.lineStrong;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, SLOW_R, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
    },
  };
}

export default function FieldScene() {
  const create = useCallback(() => createField(), []);
  return <CanvasStage create={create} />;
}
