"use client";

import { useCallback } from "react";
import { CanvasStage, type Palette, type Scene } from "./canvas-stage";

/**
 * Where the gantry posts stand, in px from the canvas top. Must match the post overhang in signal-hero.tsx
 * (`-bottom-14`, 56px).
 */
export const SIGNAL_GROUND = 56;

/** Post centre from the viewport edge at each breakpoint; mirrors the post classes in signal-hero.tsx. */
function postInset(w: number) {
  if (w >= 1024) return 20;
  if (w >= 640) return 14;
  return 7;
}

/**
 * The road under the gantry, in perspective. The posts stand on its shoulders at the ground line; above it
 * the road runs away and thins into the distance, below it the lanes open toward the viewer and keep going
 * past the bottom of the hero, where they fade into the page. Lane dashes travel toward the viewer at a
 * steady cruise. Yellow left edge line, white right edge line, dashed lane lines, as on a Texas freeway.
 */
function createRoad(): Scene {
  let w = 0;
  let h = 0;
  let cx = 0;
  let half = 0; // road half width at the ground line
  let D = 600; // distance from the vanishing point to the ground line, px
  let yv = 0; // vanishing point y
  let lanes = 4;
  let lw = 4; // line width at the ground line
  let P = 0.1; // dash period, in depth units (ground line is depth 1)
  let travel = 0;
  let fadeTop: CanvasGradient | null = null;
  let fadeBottom: CanvasGradient | null = null;
  let ctxRef: CanvasRenderingContext2D | null = null;

  // Depth z for a screen y, and back. z = 1 at the ground line, smaller is nearer.
  const yOf = (z: number) => yv + D / z;

  const gradients = (ctx: CanvasRenderingContext2D) => {
    // destination-out masks: alpha 1 removes what is drawn, so the road thins out at both ends.
    fadeTop = ctx.createLinearGradient(0, 0, 0, SIGNAL_GROUND + 8);
    fadeTop.addColorStop(0, "rgba(0,0,0,1)");
    fadeTop.addColorStop(1, "rgba(0,0,0,0)");
    const fadeLen = Math.min(h * 0.62, 260);
    fadeBottom = ctx.createLinearGradient(0, h - fadeLen, 0, h);
    fadeBottom.addColorStop(0, "rgba(0,0,0,0)");
    fadeBottom.addColorStop(1, "rgba(0,0,0,1)");
    ctxRef = ctx;
  };

  /** One strip of a line between depths za (far) and zb (near), as a filled quad. */
  const quad = (
    ctx: CanvasRenderingContext2D,
    X: number,
    za: number,
    zb: number,
  ) => {
    const ya = yOf(za);
    const yb = yOf(zb);
    const sa = 1 / za;
    const sb = 1 / zb;
    const xa = cx + X * sa;
    const xb = cx + X * sb;
    const wa = (lw * sa) / 2;
    const wb = (lw * sb) / 2;
    ctx.moveTo(xa - wa, ya);
    ctx.lineTo(xa + wa, ya);
    ctx.lineTo(xb + wb, yb);
    ctx.lineTo(xb - wb, yb);
    ctx.closePath();
  };

  return {
    warmup: 0.6,
    resize(width, height) {
      w = width;
      h = height;
      cx = w / 2;
      half = w / 2 - postInset(w);
      D = Math.max(300, w * 0.46);
      yv = SIGNAL_GROUND - D;
      lanes = w >= 640 ? 4 : 3;
      lw = w >= 1024 ? 5 : 3.5;
      // About 64px from dash to dash at the ground line.
      P = 64 / D;
      fadeTop = null;
    },
    step(dt) {
      travel = (travel + dt * (P / 1.15)) % P;
    },
    draw(ctx, c: Palette) {
      if (!w || !h) return;
      if (!fadeTop || ctxRef !== ctx) gradients(ctx);
      const zFar = D / Math.max(1, -yv); // y = 0
      const zNear = D / (h - yv); // y = h

      // Edge lines, solid: yellow on the left, white (ink) on the right.
      ctx.globalAlpha = c.dark ? 0.9 : 1;
      ctx.fillStyle = c.paint;
      ctx.beginPath();
      quad(ctx, -half, zFar, zNear);
      ctx.fill();
      ctx.fillStyle = c.dark ? c.ink2 : c.lineStrong;
      ctx.beginPath();
      quad(ctx, half, zFar, zNear);
      ctx.fill();

      // Lane lines, dashed, moving toward the viewer.
      ctx.fillStyle = c.dark ? c.ink3 : c.lineStrong;
      ctx.globalAlpha = c.dark ? 0.85 : 0.9;
      ctx.beginPath();
      for (let k = 1; k < lanes; k++) {
        const X = -half + (2 * half * k) / lanes;
        // Dash starts at depths z = n * P - travel; each dash is 40% of the period.
        const n0 = Math.floor(zNear / P) - 1;
        const n1 = Math.ceil(zFar / P) + 1;
        for (let n = n0; n <= n1; n++) {
          const zb = n * P - travel; // near end
          const za = zb + P * 0.42; // far end
          if (za <= zNear || zb >= zFar) continue;
          quad(ctx, X, Math.min(za, zFar), Math.max(zb, zNear));
        }
      }
      ctx.fill();
      ctx.globalAlpha = 1;

      // Thin into the distance above the ground line, and dissolve into the page at the bottom.
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = fadeTop!;
      ctx.fillRect(0, 0, w, SIGNAL_GROUND + 8);
      ctx.fillStyle = fadeBottom!;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "source-over";
    },
  };
}

export default function SignalRoad() {
  const create = useCallback(() => createRoad(), []);
  return <CanvasStage create={create} />;
}
