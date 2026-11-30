"use client";

import { useCallback } from "react";
import { CanvasStage, type Palette, type Scene } from "./canvas-stage";

const HOLD = 3.6; // s each message stays up
const WIPE = 0.55; // s for the new message to paint across

/**
 * A changeable message sign: a grid of dots, lit in sign yellow. Each message is set in the display face on
 * a small offscreen canvas and sampled into the dot grid, so it reads like a real board. Messages change
 * with a left-to-right wipe. Under reduced motion the first message stays.
 */
function createBoard(messages: string[]): Scene {
  let w = 0;
  let h = 0;
  let cols = 0;
  let rows = 0;
  let pitch = 6;
  let ox = 0;
  let oy = 0;
  let time = 0;
  const grids = new Map<number, Uint8Array>();

  const layout = (text: string, ctx: CanvasRenderingContext2D, maxCols: number) => {
    // Wrap to at most three lines that fit the board.
    const words = text.split(" ");
    const lines: string[] = [];
    let cur = "";
    for (const word of words) {
      const next = cur ? `${cur} ${word}` : word;
      if (ctx.measureText(next).width > maxCols && cur) {
        lines.push(cur);
        cur = word;
      } else cur = next;
    }
    if (cur) lines.push(cur);
    return lines;
  };

  const raster = (i: number, c: Palette) => {
    const hit = grids.get(i);
    if (hit) return hit;
    const S = 6; // offscreen px per dot
    const off = document.createElement("canvas");
    off.width = cols * S;
    off.height = rows * S;
    const o = off.getContext("2d", { willReadFrequently: true });
    const grid = new Uint8Array(cols * rows);
    if (!o) return grid;
    // Text is set with a cap height of up to 10 dots and lines 1.45 caps apart. Long names step the size
    // down until they fit in three lines.
    o.fillStyle = c.ink; // only the alpha is read
    o.textBaseline = "alphabetic";
    const text = messages[i % messages.length];
    const maxW = (cols - 6) * S;
    let cap = 10;
    let lines: string[] = [];
    for (; cap >= 6; cap--) {
      o.font = `700 ${Math.round((cap / 0.7) * S)}px ${c.sans}`;
      lines = layout(text, o, maxW);
      const fits = lines.every((l) => o.measureText(l).width <= maxW);
      if (fits && lines.length <= 3 && Math.round(lines.length * cap * 1.45) <= rows - 2) break;
    }
    const lineH = Math.round(cap * 1.45);
    const block = (lines.length - 1) * lineH + cap;
    const top = Math.max(1, Math.round((rows - block) / 2));
    lines.forEach((line, k) => {
      const tw = o.measureText(line).width;
      const x = Math.round((cols * S - tw) / 2 / S) * S;
      o.fillText(line, x, (top + k * lineH + cap) * S);
    });
    const data = o.getImageData(0, 0, off.width, off.height).data;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        // Coverage of the whole cell, so a dot lights when the stroke fills enough of it.
        let sum = 0;
        for (let dy = 0; dy < S; dy++) {
          const row = (y * S + dy) * off.width;
          for (let dx = 0; dx < S; dx++) sum += data[(row + x * S + dx) * 4 + 3];
        }
        grid[y * cols + x] = sum / (S * S) > 100 ? 1 : 0;
      }
    }
    grids.set(i, grid);
    return grid;
  };

  return {
    warmup: 0,
    resize(width, height) {
      w = width;
      h = height;
      // About 40 rows of dots, whatever the size; columns follow.
      pitch = Math.max(3.2, h / 40);
      rows = Math.floor((h - pitch) / pitch);
      cols = Math.floor((w - pitch) / pitch);
      ox = (w - cols * pitch) / 2 + pitch / 2;
      oy = (h - rows * pitch) / 2 + pitch / 2;
      grids.clear();
    },
    step(dt) {
      time += dt;
    },
    draw(ctx, c: Palette) {
      if (!cols || !rows) return;
      const cycle = HOLD + WIPE;
      const idx = Math.floor(time / cycle);
      const into = time - idx * cycle;
      const now = raster(idx, c);
      const prev = idx > 0 ? raster(idx - 1, c) : now;
      // The wipe front, in columns.
      const front = into < WIPE ? (into / WIPE) * (cols + 6) : Infinity;
      const r = pitch * 0.36;

      ctx.fillStyle = c.dark ? c.raised : c.ink;
      ctx.fillRect(0, 0, w, h);

      // Unlit dots first, in one path.
      ctx.fillStyle = c.dark ? c.line : c.ink3;
      ctx.globalAlpha = c.dark ? 1 : 0.28;
      ctx.beginPath();
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const on = x < front - 3 ? now[y * cols + x] : prev[y * cols + x];
          if (on) continue;
          const cx = ox + x * pitch, cy = oy + y * pitch;
          ctx.moveTo(cx + r, cy);
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
        }
      }
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = c.paint;
      ctx.beginPath();
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          // Columns inside the wipe band are dark for a beat, the way a board blanks before it redraws.
          if (x >= front - 3 && x < front) continue;
          const on = x < front - 3 ? now[y * cols + x] : prev[y * cols + x];
          if (!on) continue;
          const cx = ox + x * pitch, cy = oy + y * pitch;
          ctx.moveTo(cx + r, cy);
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
        }
      }
      ctx.fill();
    },
  };
}

export default function MessageBoard({ messages }: { messages: string[] }) {
  const key = messages.join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the message text, not the array identity
  const create = useCallback(() => createBoard(messages), [key]);
  return <CanvasStage create={create} />;
}
