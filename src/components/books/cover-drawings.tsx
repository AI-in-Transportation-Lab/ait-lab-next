import type { ReactNode } from "react";

/*
 * One engineering line drawing per 2027 cover, in a 100 x 64 viewBox. Thin hairlines with a single stroke in
 * road paint, so the four covers read as one series with a different subject each. All geometry is computed
 * from fixed numbers (no randomness), so server and client render the same markup.
 */

const r = (n: number) => +n.toFixed(2);

function Line({ d, paint }: { d: string; paint?: boolean }) {
  return (
    <path
      d={d}
      fill="none"
      vectorEffect="non-scaling-stroke"
      className={paint ? "stroke-paint" : "stroke-line-strong"}
      strokeWidth={paint ? 1.6 : 1}
      strokeLinecap="round"
    />
  );
}

/** Cable-stayed bridge in elevation: two pylons, fanned stays, the deck in paint, still water below. */
function Bridge() {
  const deck = 44;
  const stays: string[] = [];
  for (const px of [31, 69]) {
    for (let k = 1; k <= 7; k++) {
      const top = 9 + k * 1.1;
      stays.push(`M${px} ${r(top)}L${r(px - k * 4.1)} ${deck}`, `M${px} ${r(top)}L${r(px + k * 4.1)} ${deck}`);
    }
  }
  const water: string[] = [];
  for (let row = 0; row < 4; row++) {
    const y = 52 + row * 3.4;
    for (let x = (row % 2) * 4; x < 100; x += 9) water.push(`M${x} ${r(y)}h${r(4.2 - row * 0.6)}`);
  }
  return (
    <>
      <Line d={stays.join("")} />
      <Line d="M31 6V52M69 6V52M29.6 52h2.8M67.6 52h2.8" />
      <Line d={`M0 ${deck + 2.2}H100`} />
      <Line d={`M0 ${deck}H100`} paint />
      <Line d={water.join("")} />
    </>
  );
}

/** The road from the driver's seat: horizon, converging edge and lane lines, paint dashes, a sign gantry. */
function DriverView() {
  const vx = 50;
  const vy = 26;
  const toward = (x: number) => `M${vx} ${vy}L${x} 64`;
  const dashes: string[] = [];
  // Dash lengths and gaps shrink toward the horizon.
  for (let i = 0; i < 9; i++) {
    const a = 1 - Math.pow(0.72, i);
    const b = 1 - Math.pow(0.72, i + 0.5);
    const y1 = 64 - (64 - vy) * a;
    const y2 = 64 - (64 - vy) * b;
    dashes.push(`M${vx} ${r(y1)}L${vx} ${r(y2)}`);
  }
  return (
    <>
      <Line d={`M0 ${vy}H100`} />
      <Line d={[toward(-30), toward(130), toward(14), toward(86)].join("")} />
      <Line d="M24 26V9M76 26V9M24 10.5H76M24 13H76M38 13.6h24v8.4h-24z" />
      <Line d={dashes.join("")} paint />
    </>
  );
}

/** Contour lines over a rise: nested closed curves, one index contour in paint. */
function Contours() {
  const paths: { d: string; paint: boolean }[] = [];
  const cx = 56;
  const cy = 34;
  for (let k = 0; k < 11; k++) {
    const base = 3.2 + k * 4.4;
    const pts: string[] = [];
    for (let i = 0; i <= 96; i++) {
      const th = (i / 96) * Math.PI * 2;
      const rr = base * (1 + 0.16 * Math.sin(2 * th + 0.7 + k * 0.05) + 0.07 * Math.sin(3 * th + k * 0.32) + 0.035 * Math.sin(5 * th + 1.3));
      pts.push(`${i ? "L" : "M"}${r(cx + rr * Math.cos(th) * 1.25)} ${r(cy + rr * Math.sin(th) * 0.82)}`);
    }
    paths.push({ d: pts.join("") + "Z", paint: k === 5 });
  }
  return (
    <>
      {paths.map((p, i) => (
        <Line key={i} d={p.d} paint={p.paint} />
      ))}
    </>
  );
}

/** Cloverleaf interchange in plan: the freeway in paint, the crossroad, four loops and four outer ramps. */
function Cloverleaf() {
  const cx = 50;
  const cy = 32;
  const loops: string[] = [];
  const ramps: string[] = [];
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const lx = cx + sx * 11;
    const ly = cy + sy * 11;
    loops.push(`M${lx + 8.4} ${ly}a8.4 8.4 0 1 0 -16.8 0a8.4 8.4 0 1 0 16.8 0`);
    // Outer ramp from the freeway to the crossroad, sweeping round the loop.
    ramps.push(`M${cx + sx * 34} ${cy + sy * 2.6}C${cx + sx * 26} ${cy + sy * 2.6} ${cx + sx * 24} ${cy + sy * 24} ${cx + sx * 2.6} ${cy + sy * 30}`);
  }
  return (
    <>
      <Line d={loops.join("")} />
      <Line d={ramps.join("")} />
      <Line d={`M${cx - 2.6} 0V64M${cx + 2.6} 0V64`} />
      <Line d={`M0 ${cy - 2.6}H100M0 ${cy + 2.6}H100`} paint />
    </>
  );
}

const DRAWINGS: Record<string, () => ReactNode> = {
  "agentic-ai-in-civil-engineering": Bridge,
  "human-computer-interaction-in-roadway-safety": DriverView,
  "artificial-intelligence-and-generative-ai-in-civil-engineering": Contours,
  "artificial-intelligence-in-highway-engineering": Cloverleaf,
};
const FALLBACK = [Bridge, DriverView, Contours, Cloverleaf];

export function CoverDrawing({ slug, index = 0, className }: { slug: string; index?: number; className?: string }) {
  const Drawing = DRAWINGS[slug] ?? FALLBACK[index % FALLBACK.length];
  return (
    <svg viewBox="0 0 100 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" className={className}>
      <Drawing />
    </svg>
  );
}
