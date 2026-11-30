"use client";

import { useCallback } from "react";
import { CanvasStage, type Palette, type Pointer, type Scene } from "./canvas-stage";
import { isWide, rng } from "./rng";

type Node = { x: number; y: number; bx: number; by: number; a: number; rest: number; layer: number; phase: number };
type Edge = { from: number; to: number; w: number; heat: number; c1x: number; c2x: number };
type Pulse = { edge: number; t: number; dur: number; s: number };

const INPUTS = ["speed", "weather", "lighting", "road geometry", "traffic volume"];
const OUTPUT = "crash risk";
const LAYERS = [INPUTS.length, 8, 8, 6, 1];
const REACH = 90; // px around the pointer that a node feels

function bez(p0: number, p1: number, p2: number, p3: number, t: number) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

/**
 * A small feed-forward network. Signals start at the inputs, travel the curved edges as short yellow
 * strokes and light the nodes they reach; a node that is lit enough fires on to the next layer. The pointer
 * charges the nodes near it, so moving across the network sets off cascades toward the output.
 */
function createNeural(): Scene {
  const rand = rng(7301);
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const out: number[][] = [];
  const pulses: Pulse[] = [];
  let labels = true;
  let w = 0;
  let h = 0;
  let time = 0;
  let inputClock = 0.4;

  LAYERS.forEach((n, layer) => {
    for (let i = 0; i < n; i++) {
      nodes.push({ x: 0, y: 0, bx: 0, by: 0, a: 0, rest: 0, layer, phase: rand() * Math.PI * 2 });
    }
  });
  const layerStart = LAYERS.map((_, l) => LAYERS.slice(0, l).reduce((s, v) => s + v, 0));
  for (let i = 0; i < nodes.length; i++) out.push([]);
  for (let l = 0; l < LAYERS.length - 1; l++) {
    for (let i = 0; i < LAYERS[l]; i++) {
      for (let j = 0; j < LAYERS[l + 1]; j++) {
        // Sparse-ish: keep most edges, drop a few so the mesh reads as learned, not a full grid.
        if (l > 0 && l < LAYERS.length - 2 && rand() < 0.22) continue;
        const from = layerStart[l] + i;
        const to = layerStart[l + 1] + j;
        out[from].push(edges.length);
        edges.push({ from, to, w: 0.25 + rand() * 0.75, heat: 0, c1x: 0, c2x: 0 });
      }
    }
  }

  const fire = (k: number, strength = 1) => {
    const n = nodes[k];
    if (n.rest > 0) return;
    n.a = Math.max(n.a, 1);
    n.rest = 0.45;
    const options = out[k];
    if (!options.length) return;
    // Send along the two or three strongest of a random handful, the way a trained net routes signal.
    const picks = Math.min(options.length, n.layer === 0 ? 3 : rand() < 0.5 ? 1 : 2);
    const pool = [...options].sort(() => rand() - 0.5).slice(0, Math.min(options.length, 5));
    pool.sort((a, b) => edges[b].w - edges[a].w);
    for (let i = 0; i < picks; i++) {
      pulses.push({ edge: pool[i], t: 0, dur: 0.75 + rand() * 0.5, s: Math.min(1, strength) * edges[pool[i]].w });
    }
  };

  return {
    warmup: 4,
    resize(width, height) {
      w = width;
      h = height;
      labels = isWide() && w > 520;
      const left = labels ? Math.min(190, w * 0.24) : w * 0.08;
      const right = labels ? Math.min(140, w * 0.18) : w * 0.1;
      const top = Math.max(96, h * 0.16);
      const bottom = Math.max(56, h * 0.12);
      const span = w - left - right;
      for (const n of nodes) {
        const count = LAYERS[n.layer];
        const i = nodes.indexOf(n) - layerStart[n.layer];
        const colH = (h - top - bottom) * (n.layer === 0 ? 0.78 : 0.62 + 0.38 * (count / 8));
        const y0 = top + (h - top - bottom - colH) / 2;
        n.bx = left + (span * n.layer) / (LAYERS.length - 1);
        n.by = count === 1 ? top + (h - top - bottom) / 2 : y0 + (colH * i) / (count - 1);
        n.x = n.bx;
        n.y = n.by;
      }
      for (const e of edges) {
        const a = nodes[e.from];
        const b = nodes[e.to];
        const dx = b.bx - a.bx;
        e.c1x = a.bx + dx * 0.5;
        e.c2x = b.bx - dx * 0.5;
      }
    },
    step(dt, p: Pointer) {
      time += dt;
      for (const n of nodes) {
        n.x = n.bx + Math.sin(time * 0.6 + n.phase) * 2;
        n.y = n.by + Math.cos(time * 0.5 + n.phase * 1.3) * 3;
        n.a *= Math.exp(-dt * 1.8);
        n.rest = Math.max(0, n.rest - dt);
      }
      for (const e of edges) e.heat *= Math.exp(-dt * 1.4);

      // Inputs fire on their own, gently.
      inputClock -= dt;
      if (inputClock <= 0) {
        inputClock = 0.22 + rand() * 0.4;
        fire(Math.floor(rand() * LAYERS[0]), 0.9);
      }

      // The pointer charges nearby nodes; when charged, they fire.
      if (p.presence > 0.02) {
        for (let k = 0; k < nodes.length; k++) {
          const n = nodes[k];
          const d = Math.hypot(n.x - p.x, n.y - p.y);
          if (d > REACH) continue;
          n.a = Math.min(1.2, n.a + dt * 4 * (1 - d / REACH) * p.presence);
          if (n.a > 0.95) fire(k, 1);
        }
      }

      for (let i = pulses.length - 1; i >= 0; i--) {
        const q = pulses[i];
        q.t += dt / q.dur;
        const e = edges[q.edge];
        e.heat = Math.max(e.heat, 0.55 * q.s);
        if (q.t >= 1) {
          pulses.splice(i, 1);
          const n = nodes[e.to];
          n.a = Math.min(1.2, n.a + 0.35 + 0.4 * q.s);
          if (n.a > 0.62) fire(e.to, 1);
        }
      }
      if (pulses.length > 160) pulses.splice(0, pulses.length - 160);
    },
    draw(ctx, c: Palette, p) {
      const accent = c.dark ? c.paint : c.paintInk;
      const path = (e: Edge) => {
        const a = nodes[e.from];
        const b = nodes[e.to];
        ctx.moveTo(a.x, a.y);
        ctx.bezierCurveTo(e.c1x, a.y, e.c2x, b.y, b.x, b.y);
      };

      // Resting mesh.
      ctx.lineWidth = 1;
      ctx.strokeStyle = c.line;
      ctx.beginPath();
      for (const e of edges) path(e);
      ctx.stroke();

      // Edges that carried a signal recently.
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.25;
      for (const e of edges) {
        if (e.heat < 0.03) continue;
        ctx.globalAlpha = Math.min(0.55, e.heat) * (c.dark ? 0.8 : 0.7);
        ctx.beginPath();
        path(e);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Signals: a short stroke along the curve.
      ctx.strokeStyle = c.dark ? c.paint : c.paintInk;
      ctx.lineCap = "round";
      ctx.lineWidth = 2.5;
      for (const q of pulses) {
        const e = edges[q.edge];
        const a = nodes[e.from];
        const b = nodes[e.to];
        ctx.beginPath();
        for (let s = 0; s <= 4; s++) {
          const t = Math.max(0, Math.min(1, q.t - 0.07 + (s * 0.07) / 4));
          const x = bez(a.x, e.c1x, e.c2x, b.x, t);
          const y = bez(a.y, a.y, b.y, b.y, t);
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.lineCap = "butt";

      // Pointer reach, a quiet dashed ring.
      if (p.presence > 0.02) {
        ctx.globalAlpha = 0.6 * p.presence;
        ctx.strokeStyle = c.lineStrong;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, REACH, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      // Nodes.
      for (let k = 0; k < nodes.length; k++) {
        const n = nodes[k];
        const r = n.layer === LAYERS.length - 1 ? 12 : n.layer === 0 ? 6.5 : 5;
        const a = Math.min(1, n.a);
        ctx.beginPath();
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
        ctx.fillStyle = c.bg;
        ctx.fill();
        if (a > 0.02) {
          ctx.globalAlpha = a;
          ctx.fillStyle = c.paint;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.lineWidth = n.layer === LAYERS.length - 1 ? 2 : 1.5;
        ctx.strokeStyle = a > 0.35 ? accent : c.lineStrong;
        ctx.stroke();
      }

      if (!labels) return;
      ctx.font = `500 13px ${c.mono}`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "right";
      for (let i = 0; i < LAYERS[0]; i++) {
        const n = nodes[i];
        ctx.fillStyle = n.a > 0.5 ? c.ink : c.ink3;
        ctx.fillText(INPUTS[i], n.x - 16, n.y);
      }
      const o = nodes[nodes.length - 1];
      ctx.textAlign = "left";
      ctx.fillStyle = o.a > 0.5 ? c.ink : c.ink2;
      ctx.fillText(OUTPUT, o.x + 22, o.y - 8);
      // A meter under the output label: how lit the output is right now.
      const mw = 72;
      ctx.fillStyle = c.line;
      ctx.fillRect(o.x + 22, o.y + 7, mw, 3);
      ctx.fillStyle = accent;
      ctx.fillRect(o.x + 22, o.y + 7, mw * Math.min(1, o.a), 3);
    },
  };
}

export default function NeuralScene() {
  const create = useCallback(() => createNeural(), []);
  return <CanvasStage create={create} />;
}
