/**
 * The plan hero's drawing, in world units (metres): x east, y north, z up. A four-lane corridor runs north
 * from off the bottom of the sheet under a sign bridge, through a signalized intersection and a rail
 * crossing, then bends east on a horizontal curve. Everything is linework (polylines) and ground text,
 * built once; the scene projects it through a camera every frame.
 */

/** Line styles. The scene maps each to a colour, width and alpha from the theme. */
export const ST = {
  grid: 0,
  sidewalk: 1,
  curb: 2,
  edge: 3,
  lane: 4,
  center: 5,
  mark: 6,
  rail: 7,
  tie: 8,
  anno: 9,
  struct: 10,
} as const;

/** Feature ids for hover and hotspots. Lanes 0 to 3 at the end use LANE + i. */
export const F = { none: -1, curve: 0, speed: 1, rail: 2, crosswalk: 3, loops: 4, lane: 10 } as const;

export type Stroke = {
  /** x, y, z triples. */
  pts: Float32Array;
  /** Cumulative length at each point. */
  len: Float32Array;
  total: number;
  style: number;
  feature: number;
  /** Draw-in start, 0 to 1 of the load animation. */
  at: number;
};

export type Label = {
  x: number;
  y: number;
  /** Text direction (unit, on the ground). Text "up" is the left normal. */
  dx: number;
  dy: number;
  /** Cap height in metres. */
  size: number;
  text: string;
  /** "mono" annotations, "num" lane numerals, "title" lane titles. */
  kind: "mono" | "num" | "title";
  align: "left" | "center" | "right";
  feature: number;
  at: number;
  /** Projected text height (px) range where the label is fully shown; it fades outside. */
  minPx: number;
  maxPx: number;
};

/** A hotspot anchor: the feature's foot on the ground and the top it lifts to. */
export type Anchor = { feature: number; gx: number; gy: number; top: number };

/* Layout ------------------------------------------------------------------------------------------ */

export const Y0 = -520; // corridor start (off the sheet, south)
export const GY = -30; // sign bridge
export const IY = 40; // intersection
export const RY = 130; // rail crossing (track meets the centerline)
export const SIGN_Y = 185; // speed limit sign
export const PC_Y = 210; // start of the curve
export const R = 300; // curve radius
export const DELTA = (45 * Math.PI) / 180;
const L1 = PC_Y - Y0;
const LC = R * DELTA;
const L_END = L1 + LC + 520;
/** The plain stretch south of the sign bridge, where the lanes carry the thrusts at the end. */
export const LEGEND_Y = -190;

const RAIL_ANG = (46 * Math.PI) / 180;
const TAN_R = Math.tan(RAIL_ANG);

export const LANE = 3.6;
export const OFF = { center: 0.15, lane: LANE, edge: 2 * LANE, curb: 8.4, walk: 11 };
/** Lane centres, west to east. */
export const LANES = [-1.5 * LANE, -0.5 * LANE, 0.5 * LANE, 1.5 * LANE];

/** Station (feet) at a corridor distance; STA 10+00 is at the sign bridge. */
const station = (s: number) => 1000 + (s - (GY - Y0)) / 0.3048;
export const staText = (ft: number) => {
  const h = Math.floor(ft / 100);
  const r = Math.round(ft - h * 100);
  return `${h}+${String(r).padStart(2, "0")}`;
};

/** Point on the corridor at distance s along the centerline, offset o to the right (east at the start). */
function along(s: number, o: number, out: number[]) {
  if (s <= L1) {
    out[0] = o;
    out[1] = Y0 + s;
  } else if (s <= L1 + LC) {
    const t = (s - L1) / R;
    out[0] = R - (R - o) * Math.cos(t);
    out[1] = PC_Y + (R - o) * Math.sin(t);
  } else {
    const t = s - L1 - LC;
    out[0] = R - (R - o) * Math.cos(DELTA) + t * Math.sin(DELTA);
    out[1] = PC_Y + (R - o) * Math.sin(DELTA) + t * Math.cos(DELTA);
  }
}
/** Corridor distance for a y on the straight part. */
const sAt = (y: number) => y - Y0;

/* Builder ----------------------------------------------------------------------------------------- */

export function buildWorld() {
  const strokes: Stroke[] = [];
  const labels: Label[] = [];
  const tmp = [0, 0];

  /** Draw-in order follows y: the sheet draws itself from the bottom up. */
  const atY = (y: number, base = 0) => Math.min(0.85, Math.max(0, base + (y + 80) / 900));

  const add = (pts: number[], style: number, feature: number = F.none, at?: number) => {
    const n = pts.length / 3;
    if (n < 2) return;
    const p = new Float32Array(pts);
    const len = new Float32Array(n);
    let total = 0;
    for (let i = 1; i < n; i++) {
      const dx = p[i * 3] - p[i * 3 - 3];
      const dy = p[i * 3 + 1] - p[i * 3 - 2];
      const dz = p[i * 3 + 2] - p[i * 3 - 1];
      total += Math.hypot(dx, dy, dz);
      len[i] = total;
    }
    strokes.push({ pts: p, len, total, style, feature, at: at ?? atY(Math.min(p[1], p[n * 3 - 2])) });
  };
  const seg = (x0: number, y0: number, x1: number, y1: number, style: number, feature: number = F.none, z0 = 0, z1 = z0, at?: number) =>
    add([x0, y0, z0, x1, y1, z1], style, feature, at);

  /** A corridor line at offset o between distances s0 and s1, sampled on the curve. */
  const corridor = (o: number, s0: number, s1: number, style: number, feature: number = F.none) => {
    const pts: number[] = [];
    const push = (s: number) => {
      along(s, o, tmp);
      pts.push(tmp[0], tmp[1], 0);
    };
    let s = s0;
    push(s);
    while (s < s1) {
      // Straight parts need only their ends; the curve is sampled every 3 m.
      const onCurve = s >= L1 && s < L1 + LC;
      const next = onCurve ? Math.min(s1, s + 3) : s < L1 ? Math.min(s1, L1) : s1;
      s = next === s ? s1 : next;
      push(s);
    }
    add(pts, style, feature);
  };
  /** Dashes along the corridor (dash and gap in metres), as separate strokes. */
  const dashes = (o: number, s0: number, s1: number, dash: number, gap: number, style: number) => {
    for (let s = s0; s < s1; s += dash + gap) corridor(o, s, Math.min(s1, s + dash), style);
  };

  /** Breaks (corridor distance ranges) where longitudinal markings stop: intersection and track. */
  const breaksFor = (o: number): [number, number][] => {
    const yr = RY + o * TAN_R;
    return [
      [sAt(IY - 20), sAt(IY + 20)],
      [sAt(yr - 6.5), sAt(yr + 6.5)],
    ];
  };
  const withBreaks = (o: number, s0: number, s1: number, fn: (a: number, b: number) => void) => {
    let a = s0;
    for (const [b0, b1] of breaksFor(o)) {
      if (b1 <= a || b0 >= s1) continue;
      if (b0 > a) fn(a, b0);
      a = b1;
    }
    if (a < s1) fn(a, s1);
  };

  /* Grid: a faint 40 m sheet grid, which reads as the ground once the view tilts. */
  for (let x = -480; x <= 480; x += 40) seg(x, -520, x, 960, ST.grid, F.none, 0, 0, 0.02 + Math.abs(x) / 4000);
  for (let y = -520; y <= 960; y += 40) seg(-480, y, 480, y, ST.grid, F.none, 0, 0, 0.02 + Math.abs(y) / 6000);

  /* Corridor. */
  for (const side of [-1, 1]) {
    // Curb (edge of pavement) and sidewalk: the east side breaks for the cross street (a T intersection).
    if (side > 0) {
      corridor(OFF.curb, 0, sAt(IY - 15.6), ST.curb);
      corridor(OFF.curb, sAt(IY + 15.6), L_END, ST.curb);
      corridor(OFF.walk, 0, sAt(IY - 9.2), ST.sidewalk);
      corridor(OFF.walk, sAt(IY + 9.2), L_END, ST.sidewalk);
    } else {
      corridor(-OFF.curb, 0, L_END, ST.curb);
      corridor(-OFF.walk, 0, L_END, ST.sidewalk);
    }
    // Edge line, solid.
    withBreaks(side * OFF.edge, 0, L_END, (a, b) => corridor(side * OFF.edge, a, b, ST.edge));
    // Lane line, 10 ft dashes on 40 ft.
    withBreaks(side * OFF.lane, 0, L_END, (a, b) => dashes(side * OFF.lane, a, b, 3, 9, ST.lane));
    // Double yellow centerline.
    withBreaks(side * OFF.center, 0, L_END, (a, b) => corridor(side * OFF.center, a, b, ST.center));
  }

  /* Cross street at IY, to the east. */
  for (const sx of [1]) {
    const x0 = sx * 17.4;
    const x1 = sx * 480;
    for (const sy of [-1, 1]) {
      seg(x0, IY + sy * 6.6, x1, IY + sy * 6.6, ST.curb);
      // Corner return, radius 9.
      const cx = sx * 17.4;
      const cy = IY + sy * 15.6;
      const arc: number[] = [];
      for (let i = 0; i <= 12; i++) {
        const t = (i / 12) * (Math.PI / 2);
        arc.push(cx - sx * 9 * Math.cos(t), cy - sy * 9 * Math.sin(t), 0);
      }
      add(arc, ST.curb);
      // Sidewalk corner: along the corridor, then along the cross street.
      seg(sx * OFF.walk, IY + sy * 9.2, x1, IY + sy * 9.2, ST.sidewalk);
      seg(sx * 20, IY + sy * 5.4, x1, IY + sy * 5.4, ST.edge);
      seg(sx * 20, IY + sy * 0.15, x1, IY + sy * 0.15, ST.center);
    }
  }

  /* Crosswalks (ladder bars), stop bars and loops. */
  const crossBars = (y0: number, y1: number, x0: number, x1: number, alongY: boolean, feature: number) => {
    // Bars run in the direction of travel, 0.6 m wide, every 1.4 m.
    if (alongY) for (let x = x0 + 0.6; x <= x1 - 0.4; x += 1.4) add([x, y0, 0, x, y1, 0, x + 0.6, y1, 0, x + 0.6, y0, 0], ST.mark, feature);
    else for (let y = y0 + 0.6; y <= y1 - 0.4; y += 1.4) add([x0, y, 0, x1, y, 0, x1, y + 0.6, 0, x0, y + 0.6, 0], ST.mark, feature);
  };
  crossBars(IY - 19.4, IY - 16.4, -OFF.curb, OFF.curb, true, F.crosswalk);
  crossBars(IY + 16.4, IY + 19.4, -OFF.curb, OFF.curb, true, F.none);
  crossBars(IY - 6.6, IY + 6.6, 16.4, 19.4, false, F.none);
  seg(0.3, IY - 21, OFF.edge, IY - 21, ST.mark);
  seg(-OFF.edge, IY + 21, -0.3, IY + 21, ST.mark);
  seg(21, IY + 0.3, 21, IY + 5.4, ST.mark);
  for (const lx of [LANES[2], LANES[3]]) {
    for (const y of [IY - 30, IY - 62]) {
      add([lx - 0.9, y, 0, lx + 0.9, y, 0, lx + 0.9, y + 1.8, 0, lx - 0.9, y + 1.8, 0, lx - 0.9, y, 0], ST.mark, F.loops);
    }
  }

  /* Signal mast arms (far-side poles) and pedestrian signal poles. */
  const mast = (px: number, py: number, toX: number) => {
    seg(px, py, px, py, ST.struct, F.none, 0, 7.2);
    seg(px, py, toX, py, ST.struct, F.none, 6.8, 6.8);
    const dir = Math.sign(toX - px);
    for (const k of [0.38, 0.7]) {
      const hx = px + (toX - px) * k;
      add([hx - 0.25 * dir, py, 6.8, hx - 0.25 * dir, py, 5.6, hx + 0.25 * dir, py, 5.6, hx + 0.25 * dir, py, 6.8], ST.struct);
    }
  };
  mast(11.8, IY + 12, -0.6);
  mast(-11.8, IY - 12, 0.6);
  for (const [x, y] of [
    [-10.2, IY - 16.9],
    [10.2, IY - 16.9],
    [-10.2, IY + 16.9],
    [10.2, IY + 16.9],
  ]) {
    const f = y < IY && x < 0 ? F.crosswalk : F.none;
    seg(x, y, x, y, ST.struct, f, 0, 3);
    add([x - 0.25, y, 2.4, x + 0.25, y, 2.4, x + 0.25, y, 3, x - 0.25, y, 3, x - 0.25, y, 2.4], ST.struct, f);
  }

  /* Rail line, ties near the road, stop lines, crossing marks and gates. */
  const dx = Math.cos(RAIL_ANG);
  const dy = Math.sin(RAIL_ANG);
  for (const o of [-0.72, 0.72]) {
    add([-480 * dx - o * dy, RY - 480 * dy + o * dx, 0, 480 * dx - o * dy, RY + 480 * dy + o * dx, 0], ST.rail, F.rail);
  }
  for (let t = -70; t <= 70; t += 2.2) {
    const cx = t * dx;
    const cy = RY + t * dy;
    seg(cx + 1.3 * dy, cy - 1.3 * dx, cx - 1.3 * dy, cy + 1.3 * dx, ST.tie, F.rail);
  }
  // Stop lines parallel to the track, 15 ft back.
  seg(0.3, RY + 0.3 * TAN_R - 7.5, OFF.edge, RY + OFF.edge * TAN_R - 7.5, ST.mark);
  seg(-OFF.edge, RY - OFF.edge * TAN_R + 7.5, -0.3, RY - 0.3 * TAN_R + 7.5, ST.mark);
  // Crossing pavement marks: an X in each approach lane.
  for (const [lx, y] of [
    [LANES[2], RY - 34],
    [LANES[3], RY - 34],
    [LANES[0], RY + 34],
    [LANES[1], RY + 34],
  ]) {
    seg(lx - 1.2, y - 3, lx + 1.2, y + 3, ST.mark, F.rail);
    seg(lx + 1.2, y - 3, lx - 1.2, y + 3, ST.mark, F.rail);
  }
  const gate = (px: number, py: number, toX: number, feature: number) => {
    seg(px, py, px, py, ST.struct, feature, 0, 4.4);
    // Crossbuck, two boards crossing at the top of the post.
    seg(px - 0.85, py, px + 0.85, py, ST.struct, feature, 3.4, 4.6);
    seg(px - 0.85, py, px + 0.85, py, ST.struct, feature, 4.6, 3.4);
    // Gate arm, down, across the approach lanes.
    seg(px, py, toX, py, ST.struct, feature, 1.1, 1.1);
  };
  gate(9.8, RY + 9.8 * TAN_R - 4.6, 0.4, F.rail);
  gate(-9.8, RY - 9.8 * TAN_R + 4.6, -0.4, F.none);

  /* Speed limit sign before the curve: a post and a panel facing traffic. */
  seg(10.6, SIGN_Y, 10.6, SIGN_Y, ST.struct, F.speed, 0, 2.3);
  add([9.7, SIGN_Y, 2.3, 11.5, SIGN_Y, 2.3, 11.5, SIGN_Y, 4.6, 9.7, SIGN_Y, 4.6, 9.7, SIGN_Y, 2.3], ST.struct, F.speed);

  /* Sign bridge: two posts and a box truss across the road, with two panels. */
  for (const sx of [-1, 1]) seg(sx * 13, GY, sx * 13, GY, ST.struct, F.none, 0, 7.8);
  seg(-13, GY, 13, GY, ST.struct, F.none, 7.8, 7.8);
  seg(-13, GY, 13, GY, ST.struct, F.none, 7.0, 7.0);
  for (let x = -13; x < 13; x += 2.6) seg(x, GY, x + 2.6, GY, ST.struct, F.none, 7.0, 7.8);
  for (const [a, b] of [
    [-7.6, -0.8],
    [0.8, 7.6],
  ]) {
    add([a, GY, 5.3, b, GY, 5.3, b, GY, 7.0, a, GY, 7.0, a, GY, 5.3], ST.struct);
  }

  /* Curve: radius dimension, PC and PT ticks, emphasised centerline for hover. */
  {
    corridor(0, L1, L1 + LC, ST.anno, F.curve);
    const mid = L1 + LC / 2;
    along(mid, 0, tmp);
    const mx = tmp[0];
    const my = tmp[1];
    seg(R, PC_Y, mx, my, ST.anno, F.curve);
    for (const s of [L1, L1 + LC]) {
      const a = [0, 0];
      const b = [0, 0];
      along(s, -14, a);
      along(s, 14, b);
      seg(a[0], a[1], b[0], b[1], ST.anno, F.curve);
    }
    const ux = (mx - R) / R;
    const uy = (my - PC_Y) / R;
    // "R = 984'" written along the radius line, reading outward.
    labels.push(mono(R + ux * 150 - uy * 2, PC_Y + uy * 150 + ux * 2, -ux, -uy, `R = 984'`, F.curve, 0.7, "center"));
    labels.push(mono(R + ux * 150 + uy * 7, PC_Y + uy * 150 - ux * 7, -ux, -uy, `Δ = 45°00'`, F.curve, 0.72, "center"));
    along(L1, -16, tmp);
    labels.push(mono(tmp[0], tmp[1] - 2, 1, 0, `PC ${staText(station(L1))}`, F.curve, 0.6, "right", true));
    along(L1 + LC, -16, tmp);
    labels.push(mono(tmp[0], tmp[1], Math.cos(DELTA), -Math.sin(DELTA), `PT ${staText(station(L1 + LC))}`, F.curve, 0.75, "right", true));
  }

  /* Stationing on the east side: ticks every 100 ft, labels every 200 ft. */
  {
    const first = Math.ceil(station(0) / 100) * 100;
    for (let ft = first; ; ft += 100) {
      const s = (ft - 1000) * 0.3048 + (GY - Y0);
      if (s > L1 + LC + 300) break;
      const a = [0, 0];
      const b = [0, 0];
      along(s, 13, a);
      along(s, 15.5, b);
      seg(a[0], a[1], b[0], b[1], ST.anno);
      if (ft % 200 === 0 && s > 0) {
        along(s, 17, tmp);
        const nx = b[0] - a[0];
        const ny = b[1] - a[1];
        const nl = Math.hypot(nx, ny);
        labels.push(mono(tmp[0], tmp[1] - 2, nx / nl, ny / nl, `STA ${staText(ft)}`, F.none, atY(tmp[1], 0.25)));
      }
    }
  }

  /* Feature notes, plan scale. */
  labels.push(mono(OFF.walk + 3, IY - 36, 1, 0, "Loop detectors, 6' x 6'", F.loops, atY(IY, 0.3)));
  labels.push(mono(-OFF.walk - 3, IY - 18.6, 1, 0, "High-visibility crosswalk", F.crosswalk, atY(IY, 0.32), "right"));
  labels.push(mono(OFF.walk + 3, SIGN_Y - 1, 1, 0, "R2-1, 35 mph", F.speed, atY(SIGN_Y, 0.3)));
  labels.push(mono(-OFF.walk - 3, RY - 9.8 * TAN_R - 2, 1, 0, "Gates and flashers", F.rail, atY(RY, 0.32), "right"));
  labels.push(mono(-15, GY - 2, 1, 0, "Sign bridge, STA 10+00", F.none, atY(GY, 0.3), "right"));

  // Small station labels for the end view, along the west sidewalk of the plain stretch.
  for (let ft = 300; ft <= 900; ft += 100) {
    const y = GY + (ft - 1000) * 0.3048;
    if (y < Y0 + 20) continue;
    seg(-OFF.walk - 1.6, y, -OFF.walk - 0.4, y, ST.anno, F.none, 0, 0, 0.9);
    labels.push({ x: -OFF.walk - 1.9, y: y + 0.15, dx: 0, dy: 1, size: 0.48, text: `STA ${staText(ft)}`, kind: "mono", align: "left", feature: F.none, at: 0.9, minPx: 6, maxPx: 16 });
  }

  /** A plan-scale mono note, about 10 px tall on the opening sheet. (dx, dy) is the reading direction. */
  function mono(
    x: number,
    y: number,
    ddx: number,
    ddy: number,
    text: string,
    feature: number,
    at: number,
    align: Label["align"] = "left",
    small = false,
  ): Label {
    return { x, y, dx: ddx, dy: ddy, size: small ? 3.6 : 4.2, text, kind: "mono", align, feature, at, minPx: 5, maxPx: 13 };
  }

  const anchors: Anchor[] = [
    { feature: F.curve, gx: 0, gy: 0, top: 0 },
    { feature: F.speed, gx: 10.6, gy: SIGN_Y, top: 4.6 },
    { feature: F.rail, gx: 9.8, gy: RY + 9.8 * TAN_R - 4.6, top: 4.6 },
    { feature: F.crosswalk, gx: -4, gy: IY - 17.9, top: 3.4 },
    { feature: F.loops, gx: LANES[3], gy: IY - 29.1, top: 2.6 },
  ];
  along(L1 + LC * 0.25, 0, tmp);
  anchors[0].gx = tmp[0];
  anchors[0].gy = tmp[1];
  anchors[0].top = 5;

  // Strokes grouped by style so the scene changes state as little as possible.
  strokes.sort((a, b) => a.style - b.style);
  return { strokes, labels, anchors };
}

export type World = ReturnType<typeof buildWorld>;
