"use client";

import { useEffect, useRef } from "react";
import { rng } from "./rng";

/*
 * Wordmark road. The headline's letters are the road network.
 *
 * Layout: the rendered H1 is measured glyph by glyph (Range.getClientRects), each line is rasterized in the
 * same font into an offscreen canvas at the measured positions, and from that mask we take, per pixel
 * column, the top of the ink. A slope-limited lower envelope of those tops is the road for that line: it
 * runs on the letters where it can, bridges the gaps between them and ramps down to the baseline at the
 * margins. Lines alternate direction like a switchback; the last line also has a street lane on its
 * baseline, drawn as a full-width rule that carries on into the next section. All lanes join into one ring
 * through short hidden links past the screen edges, so the population stays fixed.
 *
 * Traffic: an intelligent driver model on the ring (motor vehicles follow each other), cyclists and people on
 * foot move on their own. A click or tap near a lane sets out a work zone or an incident: first it blocks the
 * lane, then vehicles pass it one at a time at a crawl, then it clears and the queue discharges.
 */

const MAX_DPR = 2;
/** Max road grade on ramps and bridges (rise over run). */
const GRADE = 0.55;
/** How far past each screen edge a lane runs before its hidden link. */
const EDGE = 90;
/** Hidden links between lanes count this long on the ring, so vehicles reappear after a short while. */
const LINK = 160;
const MAX_INC = 6;
const INC_BLOCK = 2.2;
const INC_LIFE = 7.5;
const INC_FADE = 0.7;

type Palette = { bg: string; ink: string; line: string; lineStrong: string; paint: string };

const enum Kind {
  Car,
  Taxi,
  Van,
  Truck,
  Bus,
  Bike,
  Walker,
}

type Agent = {
  kind: Kind;
  s: number;
  v: number;
  /** Desired speed spread, -1..1. */
  dev: number;
  len: number;
  /** Wheel or leg phase. */
  phase: number;
  /** 0..1, how far into a zone's merge it is drawn behind the cones. */
  merge: number;
  stopped: number;
};

type Incident = {
  on: boolean;
  kind: 0 | 1;
  s: number;
  age: number;
  /** Where it was thrown from, CSS px. */
  fx: number;
  fy: number;
};

type Counter = { cx: number; cy: number; r: Float32Array; phi: number; speed: number };

type Line = { baseline: number; asc: number; desc: number; left: number; right: number };

function readPalette(): Palette {
  const cs = getComputedStyle(document.documentElement);
  const v = (n: string) => cs.getPropertyValue(n).trim();
  return { bg: v("--bg"), ink: v("--ink"), line: v("--line"), lineStrong: v("--line-strong"), paint: v("--paint") };
}

export default function WordmarkScene() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    const section = canvas?.closest<HTMLElement>("#hero-sequence");
    const title = section?.querySelector<HTMLElement>("[data-wm-title]");
    const ctx = canvas?.getContext("2d");
    if (!canvas || !parent || !section || !title || !ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let palette = readPalette();
    let width = 0;
    let height = 0;
    let scale = 1;
    let raf = 0;
    let last = 0;
    let onScreen = false;
    let ready = false;
    let disposed = false;
    let time = 0;

    // Ring geometry, rebuilt on layout.
    let n = 0;
    let px = new Float32Array(0);
    let py = new Float32Array(0);
    let tx = new Float32Array(0);
    let ty = new Float32Array(0);
    let cum = new Float32Array(0);
    let vis = new Uint8Array(0);
    /** Pixels between ink tops and the road; > 0 where the road is a deck over open air. */
    let ringLen = 1;
    let decks: Path2D | null = null;
    let piers: Path2D | null = null;
    let rule: Path2D | null = null;
    let counters: Counter[] = [];

    const motors: Agent[] = [];
    const soft: Agent[] = [];
    const incidents: Incident[] = Array.from({ length: MAX_INC }, () => ({ on: false, kind: 0, s: 0, age: 0, fx: 0, fy: 0 }));
    let nextKind: 0 | 1 = 0;
    /** Rises with each click, decays when idle: spread of desired speeds, so idle traffic calms down. */
    let stir = 0.6;
    let idle = 0;

    // Pointer.
    let hoverX = -1e4;
    let hoverY = -1e4;
    let hoverOn = false;
    let downX = 0;
    let downY = 0;
    let downT = 0;
    let downOn = false;
    let ghostS = -1;
    let cursorSet = false;

    /** Index of the ring sample at or before arc length s (binary search, no allocation). */
    const indexAt = (s: number) => {
      let lo = 0;
      let hi = n - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (cum[mid] <= s) lo = mid;
        else hi = mid - 1;
      }
      return lo;
    };
    const wrap = (s: number) => ((s % ringLen) + ringLen) % ringLen;
    const ahead = (from: number, to: number) => wrap(to - from);

    // Scratch for position lookups.
    const at = { x: 0, y: 0, tx: 1, ty: 0, vis: 0 };
    const place = (s: number) => {
      s = wrap(s);
      const i = indexAt(s);
      const j = i + 1 < n ? i + 1 : 0;
      const seg = (j === 0 ? ringLen : cum[j]) - cum[i];
      const f = seg > 0 ? (s - cum[i]) / seg : 0;
      at.vis = vis[i] && vis[j] ? 1 : 0;
      at.x = px[i] + (px[j] - px[i]) * f;
      at.y = py[i] + (py[j] - py[i]) * f;
      at.tx = tx[i] + (tx[j] - tx[i]) * f;
      at.ty = ty[i] + (ty[j] - ty[i]) * f;
      const m = Math.hypot(at.tx, at.ty) || 1;
      at.tx /= m;
      at.ty /= m;
    };

    // ---------------------------------------------------------------- layout

    const mask = document.createElement("canvas");
    const mctx = mask.getContext("2d", { willReadFrequently: true });

    const measureLines = (originX: number, originY: number) => {
      const cs = getComputedStyle(title);
      const font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const size = parseFloat(cs.fontSize);
      const chars: { ch: string; x: number; top: number }[] = [];
      const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent ?? "";
        for (let i = 0; i < text.length; i++) {
          if (/\s/.test(text[i])) continue;
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          const r = range.getClientRects()[0];
          if (r && r.width > 0) chars.push({ ch: text[i], x: r.left - originX, top: r.top - originY });
        }
      }
      return { font, size, chars };
    };

    const layout = () => {
      if (!mctx) return;
      const pr = parent.getBoundingClientRect();
      width = Math.round(pr.width);
      height = Math.round(pr.height);
      if (width < 2 || height < 2) return;
      const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const { font, size, chars } = measureLines(pr.left, pr.top);
      if (!chars.length) return;
      scale = Math.max(0.85, Math.min(1.45, size / 185));
      mctx.font = font;
      const fm = mctx.measureText("Hg");
      const asc = fm.fontBoundingBoxAscent;
      const desc = fm.fontBoundingBoxDescent;

      // Group glyphs into lines by their box top.
      const lines: (Line & { glyphs: typeof chars })[] = [];
      for (const c of chars) {
        let line = lines.find((l) => Math.abs(l.baseline - asc - c.top) < size * 0.3);
        if (!line) {
          line = { baseline: c.top + asc, asc, desc, left: c.x, right: c.x, glyphs: [] };
          lines.push(line);
        }
        line.glyphs.push(c);
        line.left = Math.min(line.left, c.x);
        line.right = Math.max(line.right, c.x + mctx.measureText(c.ch).width);
      }
      lines.sort((a, b) => a.baseline - b.baseline);

      const span = width + EDGE * 2;
      const roads: Float32Array[] = [];
      const tops: Float32Array[] = [];
      const found: Counter[] = [];
      for (const line of lines) {
        const bandTop = Math.floor(line.baseline - asc);
        const bandH = Math.ceil(asc + desc);
        mask.width = width;
        mask.height = bandH;
        mctx.font = font;
        mctx.textBaseline = "alphabetic";
        mctx.fillStyle = "#000";
        mctx.clearRect(0, 0, width, bandH);
        for (const g of line.glyphs) mctx.fillText(g.ch, g.x, line.baseline - bandTop);
        const data = mctx.getImageData(0, 0, width, bandH).data;
        const baseRow = Math.min(bandH - 1, Math.round(line.baseline - bandTop));

        // Ink tops, above the baseline only (descenders are not road).
        const top = new Float32Array(span).fill(line.baseline);
        for (let x = 0; x < width; x++) {
          for (let y = 0; y <= baseRow; y++) {
            if (data[(y * width + x) * 4 + 3] > 110) {
              top[x + EDGE] = bandTop + y;
              break;
            }
          }
        }
        // Slope-limited lower envelope: the road never cuts a letter and never climbs steeper than GRADE.
        const road = Float32Array.from(top);
        for (let x = 1; x < span; x++) road[x] = Math.min(road[x], road[x - 1] + GRADE);
        for (let x = span - 2; x >= 0; x--) road[x] = Math.min(road[x], road[x + 1] + GRADE);
        // Round the crests a little so vehicles tilt smoothly over the tops of o, e and m.
        const smooth = Float32Array.from(road);
        for (let x = 2; x < span - 2; x++) {
          const m = (road[x - 2] + road[x - 1] + road[x] + road[x + 1] + road[x + 2]) / 5;
          smooth[x] = Math.min(m, road[x] + 0.6);
        }
        roads.push(smooth);
        tops.push(top);

        // Counters: open pixels the outside cannot reach. Only large, round ones host a loop.
        if (size * scale > 60) findCounters(data, width, bandH, bandTop, size, found);
      }
      counters = found;

      buildRing(lines, roads, tops);
      populate();
      ready = true;
    };

    const findCounters = (data: Uint8ClampedArray, w: number, h: number, offY: number, size: number, out: Counter[]) => {
      const N = w * h;
      const seen = new Uint8Array(N);
      const ink = (i: number) => data[i * 4 + 3] > 110;
      const stack = new Int32Array(N);
      let sp = 0;
      const push = (i: number) => {
        if (!seen[i] && !ink(i)) {
          seen[i] = 1;
          stack[sp++] = i;
        }
      };
      for (let x = 0; x < w; x++) {
        push(x);
        push((h - 1) * w + x);
      }
      for (let y = 0; y < h; y++) {
        push(y * w);
        push(y * w + w - 1);
      }
      const flood = () => {
        while (sp > 0) {
          const i = stack[--sp];
          const x = i % w;
          if (x > 0) push(i - 1);
          if (x < w - 1) push(i + 1);
          if (i >= w) push(i - w);
          if (i < N - w) push(i + w);
        }
      };
      flood();
      for (let i = 0; i < N; i++) {
        if (seen[i] || ink(i)) continue;
        // A new enclosed region.
        let minX = w;
        let maxX = 0;
        let minY = h;
        let maxY = 0;
        let sx = 0;
        let sy = 0;
        let area = 0;
        sp = 0;
        push(i);
        while (sp > 0) {
          const k = stack[--sp];
          const x = k % w;
          const y = (k - x) / w;
          area++;
          sx += x;
          sy += y;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (x > 0) push(k - 1);
          if (x < w - 1) push(k + 1);
          if (k >= w) push(k - w);
          if (k < N - w) push(k + w);
        }
        const bw = maxX - minX;
        const bh = maxY - minY;
        // Round and big: the bowls of o, a, e at display size (not the slit of e or the notch of A).
        if (bh < size * 0.16 || bw < Math.max(20, size * 0.085) || area < bw * bh * 0.7) continue;
        const cx = sx / area;
        const cy = sy / area;
        const r = new Float32Array(72);
        for (let a = 0; a < 72; a++) {
          const ang = (a / 72) * Math.PI * 2;
          const dx = Math.cos(ang);
          const dy = Math.sin(ang);
          let d = 1;
          for (; d < size; d += 0.5) {
            const x = Math.round(cx + dx * d);
            const y = Math.round(cy + dy * d);
            if (x < 0 || y < 0 || x >= w || y >= h || ink(y * w + x)) break;
          }
          r[a] = d - 0.5;
        }
        out.push({ cx, cy: cy + offY, r, phi: out.length * 2.1, speed: 1.5 + (out.length % 3) * 0.25 });
        if (out.length >= 4) return;
      }
    };

    const buildRing = (lines: Line[], roads: Float32Array[], tops: Float32Array[]) => {
      const lastLine = lines[lines.length - 1];
      // Lanes: each line's skyline, alternating direction, then the street on the last baseline.
      const lanes: { road: Float32Array; top: Float32Array | null; dir: number; base: number }[] = roads.map(
        (road, i) => ({ road, top: tops[i], dir: i % 2 === 0 ? 1 : -1, base: lines[i].baseline }),
      );
      const street = new Float32Array(width + EDGE * 2).fill(lastLine.baseline);
      lanes.push({ road: street, top: null, dir: -lanes[lanes.length - 1].dir, base: lastLine.baseline });

      const STEP = 2;
      const perLane = Math.floor((width + EDGE * 2 - 1) / STEP) + 1;
      n = perLane * lanes.length;
      px = new Float32Array(n);
      py = new Float32Array(n);
      tx = new Float32Array(n);
      ty = new Float32Array(n);
      cum = new Float32Array(n);
      vis = new Uint8Array(n);
      decks = new Path2D();
      piers = new Path2D();
      rule = new Path2D();

      let k = 0;
      let s = 0;
      for (const lane of lanes) {
        let drawing = false;
        let pierAt = -1e9;
        for (let j = 0; j < perLane; j++) {
          const col = lane.dir > 0 ? j * STEP : (perLane - 1 - j) * STEP;
          const x = col - EDGE;
          const y = lane.road[col];
          if (k > 0) {
            const d = j === 0 ? LINK : Math.hypot(x - px[k - 1], y - py[k - 1]);
            s += d;
          }
          px[k] = x;
          py[k] = y;
          cum[k] = s;
          vis[k] = j === 0 || j === perLane - 1 ? 0 : 1;
          // The deck is drawn where it does not lie on ink.
          if (lane.top) {
            const free = lane.top[col] - y > 1.2 || lane.top[col] >= lane.base - 0.5;
            if (free && !drawing) {
              decks.moveTo(x, y + 0.75);
              drawing = true;
            } else if (free) decks.lineTo(x, y + 0.75);
            else drawing = false;
            // Piers where the deck spans open air with nothing below it.
            const lineBase = lane.base;
            if (free && lane.top[col] >= lineBase - 0.5 && lineBase - y > 10 && Math.abs(x - pierAt) > 34 * scale) {
              piers.moveTo(x, y + 1.5);
              piers.lineTo(x, lineBase);
              pierAt = x;
            }
          }
          k++;
        }
      }
      // The street: one rule across the full width, on the baseline of the last line.
      rule.moveTo(0, lastLine.baseline + 1);
      rule.lineTo(width, lastLine.baseline + 1);
      const before = ringLen;
      ringLen = s + LINK;
      if (populated && before > 1) {
        const k = ringLen / before;
        for (const a of motors) a.s = wrap(a.s * k);
        for (const a of soft) a.s = wrap(a.s * k);
        for (const inc of incidents) inc.s = wrap(inc.s * k);
      }
      for (let i = 0; i < n; i++) {
        const a = i > 0 ? i - 1 : i;
        const b = i < n - 1 ? i + 1 : i;
        const dx = px[b] - px[a];
        const dy = py[b] - py[a];
        const m = Math.hypot(dx, dy) || 1;
        // Across a hidden link, keep the lane's own heading.
        if (m > 8) {
          tx[i] = i > 0 ? tx[i - 1] : 1;
          ty[i] = 0;
        } else {
          tx[i] = dx / m;
          ty[i] = dy / m;
        }
      }
    };

    const LEN: Record<Kind, number> = {
      [Kind.Car]: 15,
      [Kind.Taxi]: 15,
      [Kind.Van]: 17,
      [Kind.Truck]: 30,
      [Kind.Bus]: 30,
      [Kind.Bike]: 9,
      [Kind.Walker]: 4,
    };

    let populated = false;
    const populate = () => {
      const visible = ringLen - LINK * 3;
      const wantMotors = Math.max(6, Math.round(visible / (width < 640 ? 150 : 170)));
      const wantSoft = width < 640 ? 4 : 7;
      if (populated) {
        // Keep everyone where they were, as a share of the ring, when it is rebuilt.
        for (const a of motors) a.len = LEN[a.kind] * scale;
        for (const a of soft) a.len = LEN[a.kind] * scale;
        if (motors.length === wantMotors) return;
      }
      const rand = rng(91);
      const old = motors.map((a) => a.s);
      motors.length = 0;
      for (let i = 0; i < wantMotors; i++) {
        const u = rand();
        const kind = u < 0.5 ? Kind.Car : u < 0.62 ? Kind.Taxi : u < 0.75 ? Kind.Van : u < 0.89 ? Kind.Truck : Kind.Bus;
        motors.push({
          kind,
          s: old.length ? (old[i % old.length] ?? 0) : ((i + rand() * 0.4) / wantMotors) * ringLen,
          v: 30,
          dev: rand() * 2 - 1,
          len: LEN[kind] * scale,
          phase: rand() * 10,
          merge: 0,
          stopped: 0,
        });
      }
      motors.sort((a, b) => a.s - b.s);
      if (!populated) {
        soft.length = 0;
        for (let i = 0; i < wantSoft; i++) {
          const kind = i % 2 === 0 ? Kind.Walker : Kind.Bike;
          soft.push({
            kind,
            s: rand() * ringLen,
            v: 0,
            dev: rand() * 2 - 1,
            len: LEN[kind] * scale,
            phase: rand() * 10,
            merge: 0,
            stopped: 0,
          });
        }
      }
      populated = true;
    };

    // ---------------------------------------------------------------- simulation

    const freeSpeed = (a: Agent) => {
      const base = a.kind === Kind.Walker ? 14 : a.kind === Kind.Bike ? 38 : a.kind === Kind.Truck || a.kind === Kind.Bus ? 62 : 74;
      const calm = 1 - Math.min(0.18, idle * 0.006);
      return base * scale * calm * (1 + a.dev * 0.22 * stir);
    };

    /** Distance to the nearest stop point ahead for an agent at s (Infinity if none), and a speed cap. */
    const lim = { gap: Infinity, cap: Infinity };
    const limits = (a: Agent, isMotor: boolean) => {
      lim.gap = Infinity;
      lim.cap = Infinity;
      const front = a.s + a.len * 0.5;
      for (const inc of incidents) {
        if (!inc.on || inc.age > INC_LIFE) continue;
        const zoneStart = inc.s - 28 * scale;
        const d = ahead(front, zoneStart);
        const inside = ahead(zoneStart, front) < 44 * scale;
        if (inc.age < INC_BLOCK) {
          if (!inside && d < 400) lim.gap = Math.min(lim.gap, d);
          continue;
        }
        // Merge phase: crawl through, one motor vehicle at a time.
        if (inside) lim.cap = Math.min(lim.cap, 16 * scale);
        else if (d < 400) {
          lim.cap = Math.min(lim.cap, 16 * scale + d * 0.5);
          if (isMotor && zoneBusy(inc, a)) lim.gap = Math.min(lim.gap, d);
        }
      }
    };
    const zoneBusy = (inc: Incident, self: Agent) => {
      const zoneStart = inc.s - 28 * scale;
      for (const b of motors) {
        if (b === self) continue;
        const f = b.s + b.len * 0.5;
        if (ahead(zoneStart, f) < 44 * scale + b.len) return true;
      }
      return false;
    };

    const idm = (a: Agent, gap: number, dv: number, v0: number) => {
      const A = 70 * scale;
      const B = 110 * scale;
      const s0 = 5 * scale;
      const T = 0.55;
      const sStar = s0 + a.v * T + (a.v * dv) / (2 * Math.sqrt(A * B));
      const free = 1 - Math.pow(a.v / Math.max(1, v0), 4);
      return A * (free - (sStar / Math.max(0.5, gap)) ** 2);
    };

    const stepAgent = (a: Agent, leaderGap: number, leaderV: number, dt: number, isMotor: boolean) => {
      place(a.s);
      // Uphill slows, downhill helps a little.
      const climb = -at.ty;
      let v0 = freeSpeed(a) * (climb > 0 ? 1 - climb * 0.45 : 1 - climb * 0.12);
      limits(a, isMotor);
      v0 = Math.min(v0, lim.cap);
      let gap = leaderGap;
      let dv = a.v - leaderV;
      if (lim.gap < gap) {
        gap = lim.gap;
        dv = a.v;
      }
      let acc = isMotor || gap < 200 ? idm(a, gap, dv, v0) : 60 * scale * (1 - a.v / Math.max(1, v0));
      if (!isMotor) acc = Math.max(acc, -400);
      a.v = Math.max(0, a.v + acc * dt);
      if (gap < 0.5) a.v = 0;
      a.s = wrap(a.s + a.v * dt);
      a.phase += a.v * dt;
      a.stopped = a.v < 3 ? a.stopped + dt : 0;
      // Drawn behind the cones while it passes a zone.
      let m = 0;
      for (const inc of incidents) {
        if (!inc.on || inc.age < INC_BLOCK || inc.age > INC_LIFE) continue;
        const d = ahead(inc.s - 34 * scale, a.s);
        if (d < 60 * scale) m = Math.max(m, Math.sin((d / (60 * scale)) * Math.PI));
      }
      a.merge = m;
    };

    const step = (dt: number) => {
      time += dt;
      idle += dt;
      stir += (0.35 - stir) * (1 - Math.exp(-dt * 0.08));
      for (const inc of incidents) {
        if (!inc.on) continue;
        inc.age += dt;
        if (inc.age > INC_LIFE + INC_FADE) inc.on = false;
      }
      const m = motors.length;
      for (let i = m - 1; i >= 0; i--) {
        const a = motors[i];
        const b = motors[(i + 1) % m];
        const gap = m > 1 ? ahead(a.s, b.s) - b.len * 0.5 - a.len * 0.5 : Infinity;
        stepAgent(a, gap, b.v, dt, true);
      }
      for (const a of soft) stepAgent(a, Infinity, 0, dt, false);
    };

    // ---------------------------------------------------------------- drawing

    const pose = (x: number, y: number, ux: number, uy: number) => {
      // Side-on: flip instead of turning upside down when the lane runs left.
      if (ux < 0) {
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(-uy, -ux));
        ctx.scale(-1, 1);
      } else {
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(uy, ux));
      }
    };

    const halo = (lw: number) => {
      ctx.lineJoin = "round";
      ctx.lineWidth = lw;
      ctx.strokeStyle = palette.bg;
      ctx.stroke();
    };

    const wheel = (x: number, r: number) => {
      ctx.beginPath();
      ctx.arc(x, -r, r, 0, Math.PI * 2);
      ctx.fillStyle = palette.ink;
      ctx.fill();
      halo(1);
      ctx.beginPath();
      ctx.arc(x, -r, r * 0.38, 0, Math.PI * 2);
      ctx.fillStyle = palette.bg;
      ctx.fill();
    };

    /** A motor vehicle facing +x, its wheels on y = 0. */
    const drawMotor = (a: Agent, hazard: boolean) => {
      const L = a.len;
      const h = L / 2;
      const sc = scale;
      const r = 1.9 * sc;
      const body = a.kind === Kind.Taxi || a.kind === Kind.Bus ? palette.paint : palette.ink;
      ctx.beginPath();
      if (a.kind === Kind.Car || a.kind === Kind.Taxi) {
        const top = -7.4 * sc;
        const belt = -4.2 * sc;
        ctx.moveTo(-h, -r);
        ctx.lineTo(-h, belt + 0.6 * sc);
        ctx.lineTo(-h + 2.4 * sc, belt);
        ctx.lineTo(-h + 4 * sc, top);
        ctx.lineTo(h - 5.2 * sc, top);
        ctx.lineTo(h - 2.4 * sc, belt);
        ctx.lineTo(h, belt + 1 * sc);
        ctx.lineTo(h, -r);
        ctx.closePath();
        halo(2.4);
        ctx.fillStyle = body;
        ctx.fill();
        // Windows.
        ctx.beginPath();
        ctx.moveTo(-h + 4.2 * sc, belt - 0.4 * sc);
        ctx.lineTo(-h + 4.9 * sc, top + 1.1 * sc);
        ctx.lineTo(h - 5.6 * sc, top + 1.1 * sc);
        ctx.lineTo(h - 3.6 * sc, belt - 0.4 * sc);
        ctx.closePath();
        ctx.fillStyle = palette.bg;
        ctx.fill();
        ctx.fillStyle = body;
        ctx.fillRect(-0.9 * sc, top + 1 * sc, 1.2 * sc, belt - top - 1.2 * sc);
        wheel(-h + 3.6 * sc, r);
        wheel(h - 3.6 * sc, r);
      } else if (a.kind === Kind.Van) {
        const top = -9 * sc;
        ctx.moveTo(-h, -r);
        ctx.lineTo(-h, top);
        ctx.lineTo(h - 4.5 * sc, top);
        ctx.lineTo(h - 1 * sc, -5 * sc);
        ctx.lineTo(h, -4.2 * sc);
        ctx.lineTo(h, -r);
        ctx.closePath();
        halo(2.4);
        ctx.fillStyle = body;
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(h - 5.5 * sc, top + 1.3 * sc);
        ctx.lineTo(h - 2.4 * sc, -5.4 * sc);
        ctx.lineTo(h - 5.5 * sc, -5.4 * sc);
        ctx.closePath();
        ctx.fillStyle = palette.bg;
        ctx.fill();
        wheel(-h + 3.6 * sc, r);
        wheel(h - 3.8 * sc, r);
      } else if (a.kind === Kind.Truck) {
        // Trailer, then cab.
        const top = -11.5 * sc;
        ctx.rect(-h, top, L - 8 * sc, 11.5 * sc - r * 1.4);
        ctx.moveTo(h - 7 * sc, -r);
        ctx.lineTo(h - 7 * sc, -9 * sc);
        ctx.lineTo(h - 2.5 * sc, -9 * sc);
        ctx.lineTo(h, -5.5 * sc);
        ctx.lineTo(h, -r);
        ctx.closePath();
        halo(2.4);
        ctx.fillStyle = body;
        ctx.fill();
        ctx.fillStyle = palette.paint;
        ctx.fillRect(-h + 1.5 * sc, top + 3.2 * sc, L - 11 * sc, 1.1 * sc);
        ctx.beginPath();
        ctx.moveTo(h - 5.8 * sc, -8 * sc);
        ctx.lineTo(h - 3 * sc, -8 * sc);
        ctx.lineTo(h - 1.4 * sc, -5.8 * sc);
        ctx.lineTo(h - 5.8 * sc, -5.8 * sc);
        ctx.closePath();
        ctx.fillStyle = palette.bg;
        ctx.fill();
        wheel(-h + 3 * sc, r);
        wheel(-h + 7.2 * sc, r);
        wheel(h - 4 * sc, r);
      } else {
        // Bus: paint body, a row of windows.
        const top = -11 * sc;
        ctx.moveTo(-h, -r);
        ctx.lineTo(-h, top + 1 * sc);
        ctx.lineTo(-h + 1 * sc, top);
        ctx.lineTo(h - 1.5 * sc, top);
        ctx.lineTo(h, top + 2 * sc);
        ctx.lineTo(h, -r);
        ctx.closePath();
        halo(2.4);
        ctx.fillStyle = body;
        ctx.fill();
        ctx.fillStyle = palette.ink;
        const wy = top + 2 * sc;
        const wh = 3.4 * sc;
        for (let x = -h + 2 * sc; x < h - 5 * sc; x += 4.4 * sc) ctx.fillRect(x, wy, 3.2 * sc, wh);
        ctx.fillRect(h - 3.2 * sc, wy, 2.4 * sc, 6 * sc);
        wheel(-h + 5 * sc, r);
        wheel(h - 6 * sc, r);
      }
      // Headlight, and hazards when it is the vehicle stopped at an incident.
      ctx.fillStyle = palette.paint;
      if (body !== palette.paint) ctx.fillRect(h - 1.2 * sc, -4.6 * sc, 1.2 * sc, 1.3 * sc);
      if (hazard && Math.sin(time * 9) > 0) {
        ctx.fillStyle = body === palette.paint ? palette.ink : palette.paint;
        ctx.fillRect(-h, -5 * sc, 1.6 * sc, 1.6 * sc);
        ctx.fillRect(h - 1.6 * sc, -5 * sc, 1.6 * sc, 1.6 * sc);
      }
    };

    const strokeInk = (lw: number) => {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = lw + 2;
      ctx.strokeStyle = palette.bg;
      ctx.stroke();
      ctx.lineWidth = lw;
      ctx.strokeStyle = palette.ink;
      ctx.stroke();
    };

    const drawBike = (a: Agent) => {
      const sc = scale;
      const r = 2.6 * sc;
      const spin = a.phase / r;
      ctx.beginPath();
      ctx.arc(-3.4 * sc, -r, r, 0, Math.PI * 2);
      ctx.moveTo(3.4 * sc + r, -r);
      ctx.arc(3.4 * sc, -r, r, 0, Math.PI * 2);
      // Frame, rider leaning forward, pedalling.
      ctx.moveTo(-3.4 * sc, -r);
      ctx.lineTo(-0.4 * sc, -r);
      ctx.lineTo(2.4 * sc, -5.6 * sc);
      ctx.lineTo(3.4 * sc, -r);
      ctx.moveTo(-0.4 * sc, -r);
      ctx.lineTo(-1.2 * sc, -6.4 * sc);
      ctx.lineTo(1.6 * sc, -10 * sc);
      ctx.lineTo(2.6 * sc, -6.2 * sc);
      ctx.moveTo(-0.4 * sc, -r);
      ctx.lineTo(-0.4 * sc + Math.cos(spin) * 1.5 * sc, -r + Math.sin(spin) * 1.5 * sc);
      strokeInk(1.1 * sc);
      ctx.beginPath();
      ctx.arc(2.2 * sc, -11.6 * sc, 1.4 * sc, 0, Math.PI * 2);
      ctx.fillStyle = palette.ink;
      ctx.fill();
    };

    const drawWalker = (a: Agent) => {
      const sc = scale;
      const swing = a.v > 1 ? Math.sin(a.phase * 0.9) : 0;
      ctx.beginPath();
      ctx.moveTo(0, -4.6 * sc);
      ctx.lineTo(swing * 1.8 * sc, 0);
      ctx.moveTo(0, -4.6 * sc);
      ctx.lineTo(-swing * 1.8 * sc, 0);
      ctx.moveTo(0, -4.6 * sc);
      ctx.lineTo(0.2 * sc, -8.6 * sc);
      ctx.moveTo(0.1 * sc, -8 * sc);
      ctx.lineTo(-swing * 1.4 * sc, -5.4 * sc);
      strokeInk(1.2 * sc);
      ctx.beginPath();
      ctx.arc(0.3 * sc, -10.3 * sc, 1.4 * sc, 0, Math.PI * 2);
      ctx.fillStyle = palette.ink;
      ctx.fill();
    };

    const drawMoto = () => {
      const sc = scale * 0.9;
      ctx.beginPath();
      ctx.arc(-3.2 * sc, -2 * sc, 2 * sc, 0, Math.PI * 2);
      ctx.moveTo(5.2 * sc, -2 * sc);
      ctx.arc(3.2 * sc, -2 * sc, 2 * sc, 0, Math.PI * 2);
      ctx.moveTo(-3.2 * sc, -2 * sc);
      ctx.lineTo(-1 * sc, -4.4 * sc);
      ctx.lineTo(2.4 * sc, -4.4 * sc);
      ctx.lineTo(3.2 * sc, -2 * sc);
      ctx.moveTo(-0.6 * sc, -4.6 * sc);
      ctx.lineTo(0.6 * sc, -8.4 * sc);
      ctx.lineTo(2.6 * sc, -6 * sc);
      strokeInk(1.1 * sc);
      ctx.beginPath();
      ctx.arc(1 * sc, -10 * sc, 1.5 * sc, 0, Math.PI * 2);
      ctx.fillStyle = palette.paint;
      ctx.fill();
    };

    /** A traffic cone standing on y = 0. */
    const drawCone = (alpha: number) => {
      const sc = scale;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(-1.2 * sc, -10 * sc);
      ctx.lineTo(1.2 * sc, -10 * sc);
      ctx.lineTo(3.4 * sc, -1.2 * sc);
      ctx.lineTo(-3.4 * sc, -1.2 * sc);
      ctx.closePath();
      halo(2);
      ctx.fillStyle = palette.paint;
      ctx.fill();
      ctx.fillStyle = palette.bg;
      ctx.beginPath();
      ctx.moveTo(-1.9 * sc, -6.4 * sc);
      ctx.lineTo(1.9 * sc, -6.4 * sc);
      ctx.lineTo(2.3 * sc, -4.8 * sc);
      ctx.lineTo(-2.3 * sc, -4.8 * sc);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = palette.ink;
      ctx.fillRect(-4.6 * sc, -1.4 * sc, 9.2 * sc, 1.4 * sc);
      ctx.globalAlpha = 1;
    };

    /** A warning triangle on a stand. */
    const drawTriangle = (alpha: number) => {
      const sc = scale;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(0, -13 * sc);
      ctx.lineTo(5.6 * sc, -3 * sc);
      ctx.lineTo(-5.6 * sc, -3 * sc);
      ctx.closePath();
      halo(3);
      ctx.fillStyle = palette.paint;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -9.4 * sc);
      ctx.lineTo(2.6 * sc, -4.8 * sc);
      ctx.lineTo(-2.6 * sc, -4.8 * sc);
      ctx.closePath();
      ctx.fillStyle = palette.bg;
      ctx.fill();
      ctx.fillStyle = palette.ink;
      ctx.fillRect(-0.6 * sc, -3 * sc, 1.2 * sc, 3 * sc);
      ctx.fillRect(-3 * sc, -1 * sc, 6 * sc, 1 * sc);
      ctx.globalAlpha = 1;
    };

    const drawAgent = (a: Agent, isMotor: boolean) => {
      place(a.s);
      if (!at.vis) return;
      if (at.x < -40 || at.x > width + 40) return;
      ctx.save();
      // Passing a zone: drawn a little smaller and set back, as if in the far lane behind the cones.
      const back = a.merge;
      pose(at.x + at.ty * back * 3 * scale, at.y - Math.abs(at.tx) * back * 3 * scale, at.tx, at.ty);
      if (back > 0) ctx.scale(1 - back * 0.12, 1 - back * 0.12);
      if (isMotor) {
        let hazard = false;
        if (a.stopped > 0.4) {
          for (const inc of incidents) {
            if (inc.on && inc.kind === 1 && inc.age < INC_LIFE && ahead(a.s, inc.s) < 48 * scale) hazard = true;
          }
        }
        drawMotor(a, hazard);
      } else if (a.kind === Kind.Bike) drawBike(a);
      else drawWalker(a);
      ctx.restore();
    };

    const drawIncident = (inc: Incident) => {
      const fadeIn = Math.min(1, inc.age / 0.35);
      const alpha = inc.age > INC_LIFE ? Math.max(0, 1 - (inc.age - INC_LIFE) / INC_FADE) : 1;
      const count = inc.kind === 0 ? 3 : 1;
      for (let c = 0; c < count; c++) {
        // A short taper: cones spaced upstream of the point.
        const s = inc.s - c * 11 * scale;
        place(s);
        if (!at.vis) continue;
        const delay = c * 0.08;
        const t = Math.max(0, Math.min(1, (inc.age - delay) / 0.35));
        if (t <= 0) continue;
        // Thrown from the pointer: a short arc down onto the road.
        const e = t * t;
        const x = inc.fx + (at.x - inc.fx) * t;
        const y = inc.fy + (at.y - inc.fy) * e - Math.sin(t * Math.PI) * 14 * scale * (1 - fadeIn * 0.3);
        ctx.save();
        pose(x, y, at.tx, at.ty);
        if (inc.kind === 0) drawCone(alpha);
        else drawTriangle(alpha);
        ctx.restore();
      }
    };

    const draw = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!ready || !decks || !piers || !rule) return;
      const dpr = canvas.width / Math.max(1, width);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.lineCap = "butt";
      ctx.lineWidth = 1;
      ctx.strokeStyle = palette.line;
      ctx.stroke(piers);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = palette.lineStrong;
      ctx.stroke(decks);
      ctx.lineWidth = 2;
      ctx.stroke(rule);

      for (const c of counters) {
        const a = ((c.phi % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const f = (a / (Math.PI * 2)) * 72;
        const i0 = Math.floor(f) % 72;
        const i1 = (i0 + 1) % 72;
        const rr = c.r[i0] + (c.r[i1] - c.r[i0]) * (f - Math.floor(f));
        const x = c.cx + Math.cos(a) * rr;
        const y = c.cy + Math.sin(a) * rr;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a - Math.PI / 2);
        drawMoto();
        ctx.restore();
      }

      for (const a of soft) drawAgent(a, false);
      for (const a of motors) drawAgent(a, true);
      for (const inc of incidents) if (inc.on) drawIncident(inc);

      if (ghostS >= 0 && hoverOn) {
        place(ghostS);
        ctx.save();
        pose(at.x, at.y, at.tx, at.ty);
        drawCone(0.45);
        ctx.restore();
      }
    };

    // ---------------------------------------------------------------- pointer

    /** Nearest visible ring point to (x, y) within reach; returns its arc length or -1. */
    const snap = (x: number, y: number) => {
      const reach = (width < 640 ? 56 : 80) * Math.max(0.8, scale);
      let best = reach * reach;
      let bi = -1;
      for (let i = 0; i < n; i++) {
        if (!vis[i] || px[i] < 8 || px[i] > width - 8) continue;
        const dx = px[i] - x;
        // Points below the road count a little closer: people click on the letter, under its top.
        const dy = (py[i] - y) * (y > py[i] ? 0.45 : 1);
        const d = dx * dx + dy * dy;
        if (d < best) {
          best = d;
          bi = i;
        }
      }
      return bi < 0 ? -1 : cum[bi];
    };

    const interactive = (t: EventTarget | null) =>
      t instanceof Element && !!t.closest("a, button, input, select, textarea, label, [role='button'], summary");

    const local = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      hoverX = e.clientX - r.left;
      hoverY = e.clientY - r.top;
      return hoverX >= 0 && hoverY >= 0 && hoverX <= r.width && hoverY <= r.height;
    };

    const setCursor = (on: boolean) => {
      if (on === cursorSet) return;
      cursorSet = on;
      section.style.cursor = on ? "pointer" : "";
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const inside = local(e);
      hoverOn = inside && !interactive(e.target) && !reduce.matches;
      ghostS = hoverOn && ready ? snap(hoverX, hoverY) : -1;
      setCursor(ghostS >= 0);
      if (!raf) draw();
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === "mouse") {
        hoverOn = false;
        ghostS = -1;
        setCursor(false);
      }
    };
    const onDown = (e: PointerEvent) => {
      downOn = local(e) && !interactive(e.target) && e.button === 0 && !reduce.matches;
      downX = e.clientX;
      downY = e.clientY;
      downT = performance.now();
    };
    const onUp = (e: PointerEvent) => {
      if (!downOn || !ready) return;
      downOn = false;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 10 || performance.now() - downT > 700) return;
      local(e);
      const s = snap(hoverX, hoverY);
      if (s < 0) return;
      // Reuse a free slot, or the oldest.
      let slot = incidents[0];
      for (const inc of incidents) {
        if (!inc.on) {
          slot = inc;
          break;
        }
        if (inc.age > slot.age) slot = inc;
      }
      slot.on = true;
      slot.kind = nextKind;
      nextKind = nextKind === 0 ? 1 : 0;
      slot.s = s;
      slot.age = 0;
      slot.fx = hoverX;
      slot.fy = hoverY;
      stir = Math.min(1.4, stir + 0.35);
      idle = 0;
      if (e.pointerType !== "mouse") ghostS = -1;
    };

    // ---------------------------------------------------------------- loop

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      if (ready) {
        const sub = dt > 1 / 45 ? 2 : 1;
        for (let i = 0; i < sub; i++) step(dt / sub);
        for (const c of counters) c.phi -= c.speed * dt;
      }
      draw();
    };

    const still = () => {
      if (!ready) return;
      for (let i = 0; i < 480; i++) step(1 / 60);
      draw();
    };

    const sync = () => {
      const run = onScreen && !document.hidden && !reduce.matches && ready;
      if (run && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      } else if (!run && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (ready) {
        canvas.dataset.on = "1";
        section.dataset.wmLive = "";
      }
    };

    let pending = 0;
    const relayout = () => {
      if (pending || disposed) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        const wasReady = ready;
        layout();
        if (reduce.matches) {
          if (!wasReady) still();
          else draw();
        } else if (!raf) draw();
        sync();
      });
    };

    const ro = new ResizeObserver(relayout);
    ro.observe(parent);
    ro.observe(title);
    const io = new IntersectionObserver(
      ([e]) => {
        onScreen = e.isIntersecting;
        sync();
      },
      { threshold: 0 },
    );
    io.observe(canvas);
    const mo = new MutationObserver(() => {
      palette = readPalette();
      if (!raf) draw();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", sync);
    const onReduce = () => {
      hoverOn = false;
      ghostS = -1;
      setCursor(false);
      sync();
      if (reduce.matches) still();
    };
    reduce.addEventListener("change", onReduce);
    // The glyph positions are only right once the display face is in.
    const fontsReady = document.fonts?.ready ?? Promise.resolve();
    void fontsReady.then(() => {
      if (!disposed) relayout();
    });
    document.fonts?.addEventListener?.("loadingdone", relayout);

    return () => {
      disposed = true;
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", sync);
      reduce.removeEventListener("change", onReduce);
      document.fonts?.removeEventListener?.("loadingdone", relayout);
      if (pending) cancelAnimationFrame(pending);
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      section.style.cursor = "";
      delete section.dataset.wmLive;
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 block opacity-0 transition-opacity duration-700 ease-road data-[on='1']:opacity-100"
    />
  );
}
