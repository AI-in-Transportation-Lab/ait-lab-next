import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { AREA_SHORT } from "@/lib/research-area-labels";

/**
 * A drawn cover for a paper, so every card has one without fetching anything. The drawing is a small piece of
 * road picked by the paper's first research area (a crosswalk for pedestrian papers, a rail crossing for rail
 * papers, sensor arcs for automated vehicles, and so on), and its geometry is seeded by the paper id, so each
 * paper always gets the same cover and no two look quite alike. Plain SVG in theme tokens: it follows the theme,
 * costs no requests and cannot break. No hooks, so it renders on the server and in the client list.
 */
export function PaperCover({
  id,
  area,
  className,
  label = true,
}: {
  id: string;
  /** First research area slug, or undefined for the general drawing. */
  area?: string;
  className?: string;
  /** Show the area name on the cover. */
  label?: boolean;
}) {
  const r = rng(id);
  const Motif = (area && MOTIFS[area]) || General;
  const name = area ? AREA_SHORT[area] : undefined;
  return (
    <div aria-hidden="true" className={cn("relative aspect-[16/9] w-full shrink-0 overflow-hidden border-b border-line bg-bg", className)}>
      <svg
        viewBox="0 0 320 180"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full transition-transform duration-500 ease-road group-hover:scale-[1.03] motion-reduce:transition-none"
        fill="none"
      >
        {Motif({ r })}
      </svg>
      {label && name ? (
        <span className="absolute bottom-3 left-3 rounded-[2px] border border-line bg-bg px-2 py-1 text-[13px] font-semibold leading-none text-ink">
          {name}
        </span>
      ) : null}
    </div>
  );
}

/* ---------- seeded numbers ---------- */

type Rand = () => number;

/** mulberry32 seeded with a string hash: the same id always gives the same sequence. */
function rng(seed: string): Rand {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (r: Rand, lo: number, hi: number) => lo + r() * (hi - lo);
const f = (n: number) => Math.round(n * 10) / 10;

/** Point on a cubic Bezier at t. */
function bez(p: number[], t: number): [number, number] {
  const u = 1 - t;
  const x = u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6];
  const y = u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7];
  return [x, y];
}
const curve = (p: number[]) => `M ${f(p[0])} ${f(p[1])} C ${f(p[2])} ${f(p[3])} ${f(p[4])} ${f(p[5])} ${f(p[6])} ${f(p[7])}`;

/* ---------- road parts ---------- */

/** Edge lines: drawn first, under every road surface, so crossings stay clean. */
const Edge = ({ d, w }: { d: string; w: number }) => <path d={d} className="stroke-ink-3" strokeWidth={w + 4} strokeLinecap="butt" />;
const Surface = ({ d, w }: { d: string; w: number }) => <path d={d} className="stroke-raised" strokeWidth={w} strokeLinecap="butt" />;
const CenterLine = ({ d, dash = true }: { d: string; dash?: boolean }) => (
  <path d={d} className="stroke-paint-ink" strokeWidth={2} strokeDasharray={dash ? "12 9" : undefined} />
);
const Road = ({ d, w, center = true }: { d: string; w: number; center?: boolean }) => (
  <>
    <Edge d={d} w={w} />
    <Surface d={d} w={w} />
    {center ? <CenterLine d={d} /> : null}
  </>
);

/* ---------- motifs ---------- */

type MotifProps = { r: Rand };

/** A curving road, sometimes passing over a second one. */
function General({ r }: MotifProps): ReactNode {
  const main = [-40, between(r, 30, 150), between(r, 60, 140), between(r, -20, 200), between(r, 180, 260), between(r, -20, 200), 360, between(r, 30, 150)];
  const under = r() < 0.55;
  const cross = [between(r, 40, 280), -30, between(r, 60, 260), 60, between(r, 60, 260), 120, between(r, 40, 280), 210];
  return (
    <>
      {under ? <Road d={curve(cross)} w={34} /> : null}
      <Road d={curve(main)} w={46} />
    </>
  );
}

/** A tight curve with a yellow warning sign and skid marks. */
function Crash({ r }: MotifProps): ReactNode {
  const flip = r() < 0.5;
  const y0 = between(r, 130, 170);
  const p = [-30, y0, between(r, 150, 210), y0, between(r, 110, 170), between(r, 10, 40), 350, between(r, 20, 60)];
  if (flip) for (let i = 1; i < 8; i += 2) p[i] = 180 - p[i];
  const t = between(r, 0.42, 0.55);
  const [sx, sy] = bez(p, t);
  const [ex, ey] = bez(p, t + 0.08);
  const dx = ex - sx;
  const dy = ey - sy;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * 6;
  const ny = (dx / len) * 6;
  const signX = f(Math.min(290, Math.max(30, sx + nx * 7)));
  const signY = f(Math.min(150, Math.max(30, sy + ny * 7)));
  return (
    <>
      <Road d={curve(p)} w={48} />
      {[-1, 1].map((k) => (
        <path
          key={k}
          d={`M ${f(sx + nx * k * 0.6)} ${f(sy + ny * k * 0.6)} Q ${f(sx + dx / 2 + nx * k * 0.9 + nx * 1.5)} ${f(sy + dy / 2 + ny * k * 0.9 + ny * 1.5)} ${f(ex + nx * k * 0.6 + nx * 3)} ${f(ey + ny * k * 0.6 + ny * 3)}`}
          className="stroke-ink-3"
          strokeWidth={2.5}
          strokeLinecap="round"
        />
      ))}
      <line x1={signX} y1={signY} x2={signX} y2={f(signY + 30)} className="stroke-ink-3" strokeWidth={2} />
      <rect x={-13} y={-13} width={26} height={26} rx={2} transform={`translate(${signX} ${signY}) rotate(45)`} className="fill-paint stroke-on-paint" strokeWidth={1.5} />
      <rect x={signX - 1.5} y={signY - 8} width={3} height={10} className="fill-on-paint" />
      <rect x={signX - 1.5} y={signY + 4} width={3} height={3} className="fill-on-paint" />
    </>
  );
}

/** A street with a zebra crosswalk and stop bars. */
function Pedestrians({ r }: MotifProps): ReactNode {
  const angle = f(between(r, -14, 14));
  const cx = f(between(r, 110, 210));
  const lanesTop = 58;
  const width = 64;
  const bars = 6;
  return (
    <g transform={`rotate(${angle} 160 90)`}>
      <Road d={`M -60 90 L 380 90`} w={width} center={false} />
      <path d={`M -60 90 L ${cx - 30} 90 M ${cx + 30} 90 L 380 90`} className="stroke-paint-ink" strokeWidth={2} strokeDasharray="12 9" />
      {Array.from({ length: bars }, (_, i) => (
        <rect key={i} x={cx - 16} y={lanesTop + 2 + i * (width / bars)} width={32} height={width / bars - 4} className="fill-ink-2" />
      ))}
      <rect x={cx - 26} y={90} width={3} height={width / 2 - 1} className="fill-ink-2" />
      <rect x={cx + 23} y={lanesTop + 1} width={3} height={width / 2 - 1} className="fill-ink-2" />
    </g>
  );
}

/** A straight road to the horizon with a speed limit sign. */
function Speed({ r }: MotifProps): ReactNode {
  const vx = between(r, 110, 190);
  const vy = 46;
  const bl = between(r, -10, 50);
  const br = between(r, 250, 300);
  const mid = (bl + br) / 2;
  const limits = [25, 30, 35, 40, 45, 55, 65, 70];
  const limit = limits[Math.floor(r() * limits.length)];
  const right = vx < 150;
  const sx = right ? 252 : 24;
  const dashes = [0.08, 0.2, 0.36, 0.58, 0.86];
  return (
    <>
      <line x1={0} y1={vy} x2={320} y2={vy} className="stroke-line-strong" strokeWidth={1} />
      <path d={`M ${f(vx - 3)} ${vy} L ${f(vx + 3)} ${vy} L ${f(br)} 180 L ${f(bl)} 180 Z`} className="fill-raised" />
      <path d={`M ${f(vx - 3)} ${vy} L ${f(bl)} 180 M ${f(vx + 3)} ${vy} L ${f(br)} 180`} className="stroke-ink-3" strokeWidth={2} />
      {dashes.map((t, i) => {
        const a = t;
        const b = t + 0.05 + i * 0.02;
        return (
          <line
            key={t}
            x1={f(vx + (mid - vx) * a)}
            y1={f(vy + (180 - vy) * a)}
            x2={f(vx + (mid - vx) * Math.min(b, 1))}
            y2={f(vy + (180 - vy) * Math.min(b, 1))}
            className="stroke-paint-ink"
            strokeWidth={f(1 + i * 0.9)}
          />
        );
      })}
      <line x1={sx + 22} y1={110} x2={sx + 22} y2={168} className="stroke-ink-3" strokeWidth={2.5} />
      <rect x={sx} y={52} width={44} height={58} rx={4} className="fill-ink" />
      <rect x={sx + 3} y={55} width={38} height={52} rx={2.5} className="stroke-bg" strokeWidth={1.5} />
      <text x={sx + 22} y={96} textAnchor="middle" className="fill-bg font-display" fontSize={28} fontWeight={700}>
        {limit}
      </text>
    </>
  );
}

/** A four-way intersection or a roundabout. */
function Roadway({ r }: MotifProps): ReactNode {
  const cx = f(between(r, 120, 200));
  const cy = f(between(r, 70, 110));
  if (r() < 0.5) {
    const h = `M -20 ${cy} L 340 ${cy}`;
    const v = `M ${cx} -20 L ${cx} 200`;
    const w = 48;
    const half = w / 2 + 2;
    return (
      <>
        <Edge d={h} w={w} />
        <Edge d={v} w={w} />
        <Surface d={h} w={w} />
        <Surface d={v} w={w} />
        <path
          d={`M -20 ${cy} L ${cx - half - 8} ${cy} M ${cx + half + 8} ${cy} L 340 ${cy} M ${cx} -20 L ${cx} ${cy - half - 8} M ${cx} ${cy + half + 8} L ${cx} 200`}
          className="stroke-paint-ink"
          strokeWidth={2}
          strokeDasharray="12 9"
        />
        <path
          d={`M ${cx - half - 6} ${cy} L ${cx - half - 6} ${cy + half - 2} M ${cx + half + 6} ${cy} L ${cx + half + 6} ${cy - half + 2} M ${cx} ${cy - half - 6} L ${cx - half + 2} ${cy - half - 6} M ${cx} ${cy + half + 6} L ${cx + half - 2} ${cy + half + 6}`}
          className="stroke-ink-2"
          strokeWidth={3}
        />
      </>
    );
  }
  const ring = 46;
  const w = 28;
  const start = r() * 90;
  const legs = (r() < 0.5 ? [0, 90, 180, 270] : [0, 120, 240]).map((a) => ((a + start) * Math.PI) / 180);
  const legPath = legs.map((a) => `M ${cx} ${cy} L ${f(cx + Math.cos(a) * 400)} ${f(cy + Math.sin(a) * 400)}`).join(" ");
  const circle = `M ${cx - ring} ${cy} a ${ring} ${ring} 0 1 0 ${ring * 2} 0 a ${ring} ${ring} 0 1 0 ${-ring * 2} 0`;
  return (
    <>
      <Edge d={legPath} w={w} />
      <Edge d={circle} w={w} />
      <Surface d={legPath} w={w} />
      <Surface d={circle} w={w} />
      <circle cx={cx} cy={cy} r={ring - w / 2 - 2} className="fill-bg stroke-ink-3" strokeWidth={2} />
      <circle cx={cx} cy={cy} r={ring} className="stroke-ink-2" strokeWidth={1.5} strokeDasharray="8 8" />
    </>
  );
}

/** A wide multilane road with lane lines and arrows. */
function Markings({ r }: MotifProps): ReactNode {
  const angle = f(between(r, -18, 18));
  const arrows = [between(r, 20, 120), between(r, 160, 280)];
  const lanes = [66, 114];
  const arrow = (x: number, y: number) => (
    <path d={`M ${f(x)} ${y - 3} L ${f(x + 22)} ${y - 3} L ${f(x + 22)} ${y - 8} L ${f(x + 34)} ${y} L ${f(x + 22)} ${y + 8} L ${f(x + 22)} ${y + 3} L ${f(x)} ${y + 3} Z`} className="fill-ink-2" />
  );
  return (
    <g transform={`rotate(${angle} 160 90)`}>
      <rect x={-80} y={36} width={480} height={108} className="fill-raised" />
      <path d="M -80 40 L 400 40 M -80 140 L 400 140" className="stroke-ink-2" strokeWidth={3} />
      <path d="M -80 88 L 400 88 M -80 92 L 400 92" className="stroke-paint-ink" strokeWidth={2} />
      <path d="M -80 64 L 400 64 M -80 116 L 400 116" className="stroke-ink-2" strokeWidth={2} strokeDasharray="14 12" />
      {arrow(arrows[0], lanes[0] - 14)}
      <g transform={`rotate(180 ${f(arrows[1] + 17)} ${lanes[1] + 14})`}>
        {arrow(arrows[1], lanes[1] + 14)}
      </g>
    </g>
  );
}

/** Hourly counts over a road with count tubes. */
function TrafficData({ r }: MotifProps): ReactNode {
  const n = 13;
  const amPeak = between(r, 2, 4);
  const pmPeak = between(r, 8, 11);
  const heights = Array.from({ length: n }, (_, i) => {
    const v = Math.exp(-((i - amPeak) ** 2) / 3) * between(r, 0.7, 1) + Math.exp(-((i - pmPeak) ** 2) / 4) * between(r, 0.8, 1);
    return f(10 + 74 * Math.min(1, v + 0.12 + r() * 0.1));
  });
  const top = heights.indexOf(Math.max(...heights));
  const tube = between(r, 40, 260);
  return (
    <>
      <Road d="M -20 150 L 340 150" w={36} />
      <path d={`M ${f(tube)} 130 L ${f(tube)} 170 M ${f(tube + 8)} 130 L ${f(tube + 8)} 170`} className="stroke-ink-2" strokeWidth={1.5} />
      <line x1={24} y1={118} x2={296} y2={118} className="stroke-line-strong" strokeWidth={1} />
      {heights.map((h, i) => (
        <rect key={i} x={30 + i * 20.5} y={118 - h} width={13} height={h} rx={1} className={i === top ? "fill-paint" : "fill-line-strong"} />
      ))}
    </>
  );
}

/** A railroad crossing a road, with a crossbuck. */
function Rail({ r }: MotifProps): ReactNode {
  const x = between(r, 120, 200);
  const road = `M ${f(x - 30)} -20 L ${f(x + 30)} 200`;
  const y0 = between(r, 40, 140);
  const y1 = between(r, 40, 140);
  const dx = 360;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const ties = Array.from({ length: 30 }, (_, i) => {
    const t = i / 29;
    const px = -20 + dx * t;
    const py = y0 + dy * t;
    return `M ${f(px - nx * 13)} ${f(py - ny * 13)} L ${f(px + nx * 13)} ${f(py + ny * 13)}`;
  }).join(" ");
  const rail = (k: number) => `M ${f(-20 + nx * k)} ${f(y0 + ny * k)} L ${f(340 + nx * k)} ${f(y1 + ny * k)}`;
  const bx = x + 70 > 290 ? x - 70 : x + 70;
  const by = 38;
  return (
    <>
      <Road d={road} w={44} />
      <path d={ties} className="stroke-ink-3" strokeWidth={3.5} />
      <path d={`${rail(-7)} ${rail(7)}`} className="stroke-ink-2" strokeWidth={2.5} />
      <line x1={f(bx)} y1={by} x2={f(bx)} y2={by + 70} className="stroke-ink-3" strokeWidth={2.5} />
      {[35, -35].map((a) => (
        <rect key={a} x={-26} y={-5} width={52} height={10} rx={1} transform={`translate(${f(bx)} ${by}) rotate(${a})`} className="fill-ink stroke-bg" strokeWidth={1} />
      ))}
    </>
  );
}

/** Three lanes, a yellow vehicle sensing the road ahead. */
function Automated({ r }: MotifProps): ReactNode {
  const angle = f(between(r, -10, 10));
  const lanes = [62, 90, 118];
  const ego = Math.floor(r() * 3);
  const ex = between(r, 60, 150);
  const others = [0, 1, 2].filter((l) => l !== ego).map((l) => ({ l, x: between(r, 10, 290) }));
  return (
    <g transform={`rotate(${angle} 160 90)`}>
      <rect x={-80} y={46} width={480} height={88} className="fill-raised" />
      <path d="M -80 48 L 400 48 M -80 132 L 400 132" className="stroke-ink-3" strokeWidth={3} />
      <path d="M -80 76 L 400 76 M -80 104 L 400 104" className="stroke-ink-2" strokeWidth={2} strokeDasharray="14 12" />
      {others.map((o) => (
        <rect key={o.l} x={f(o.x)} y={lanes[o.l] - 8} width={30} height={16} rx={4} className="fill-line-strong" />
      ))}
      {[26, 42, 58].map((rad, i) => (
        <path
          key={rad}
          d={`M ${f(ex + 30 + rad * Math.cos(-0.7))} ${f(lanes[ego] + rad * Math.sin(-0.7))} A ${rad} ${rad} 0 0 1 ${f(ex + 30 + rad * Math.cos(0.7))} ${f(lanes[ego] + rad * Math.sin(0.7))}`}
          className="stroke-paint-ink"
          strokeWidth={2}
          opacity={1 - i * 0.28}
        />
      ))}
      <rect x={f(ex)} y={lanes[ego] - 8} width={30} height={16} rx={4} className="fill-paint" />
    </g>
  );
}

/** Lines of text that run on as lane lines, with a few words picked out. */
function TextMining({ r }: MotifProps): ReactNode {
  const rows = 8;
  return (
    <>
      {Array.from({ length: rows }, (_, i) => {
        const y = 26 + i * 18;
        let x = 20;
        const words: ReactNode[] = [];
        const end = between(r, 120, 190);
        let k = 0;
        while (x < end) {
          const w = between(r, 10, 34);
          const hot = r() < 0.09;
          words.push(<rect key={k++} x={f(x)} y={y - 4} width={f(w)} height={8} rx={2} className={hot ? "fill-paint" : "fill-line-strong"} />);
          x += w + 6;
        }
        return (
          <g key={i}>
            {words}
            <line x1={f(x + 6)} y1={y} x2={340} y2={y} className="stroke-ink-3" strokeWidth={2} strokeDasharray="12 9" />
          </g>
        );
      })}
    </>
  );
}

const MOTIFS: Record<string, (p: MotifProps) => ReactNode> = {
  "crash-prediction": Crash,
  "vulnerable-road-users": Pedestrians,
  "speed-management": Speed,
  "roadway-design": Roadway,
  "pavement-markings": Markings,
  "traffic-data": TrafficData,
  "rail-crossings": Rail,
  "automated-vehicles": Automated,
  "text-mining-ai": TextMining,
};
