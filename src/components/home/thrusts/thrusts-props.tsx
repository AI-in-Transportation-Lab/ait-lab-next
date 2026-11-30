"use client";

import { motion, useSpring, useTransform, type MotionValue } from "motion/react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/cn";

/*
 * The four thrust drawings ("props"). Each is a plan drawing in one 560 x 440 sheet: ink linework,
 * paint yellow for the part that matters, mono annotations. A drawing is driven by one progress value
 * (0 to 1): at 0 it shows a calm base drawing, and as the value rises the story is drawn on top of it.
 * The scrollytelling stage feeds it scroll progress; under reduced motion and without JS it sits at 1,
 * the finished drawing. Nothing loops.
 */

export const VIEW_W = 560;
export const VIEW_H = 440;

export type PropDrawingProps = { progress: MotionValue<number>; className?: string };

/** 0 to 1 across [from, to] of the drawing's progress. */
function useSpan(p: MotionValue<number>, from: number, to: number) {
  return useTransform(p, [from, to], [0, 1], { clamp: true });
}

/** A stroke drawn on between `from` and `to`. Hidden before it starts (a 0-length round cap still shows). */
function Draw({
  p,
  from,
  to,
  as = "path",
  className,
  ...rest
}: {
  p: MotionValue<number>;
  from: number;
  to: number;
  as?: "path" | "circle" | "line" | "polyline";
} & Omit<ComponentPropsWithoutRef<"path"> & ComponentPropsWithoutRef<"circle"> & ComponentPropsWithoutRef<"line">, "style" | "ref">) {
  const len = useSpan(p, from, to);
  const opacity = useTransform(p, [from, from + 0.005], [0, 1], { clamp: true });
  const Tag = motion[as] as typeof motion.path;
  return <Tag className={cn("fill-none", className)} style={{ pathLength: len, opacity }} {...(rest as object)} />;
}

/** A group that fades in between `from` and `to`. */
function Fade({
  p,
  from,
  to,
  out,
  children,
  className,
}: {
  p: MotionValue<number>;
  from: number;
  to: number;
  /** Optional [from, to] to fade back out. */
  out?: [number, number];
  children: ReactNode;
  className?: string;
}) {
  const opacity = useTransform(
    p,
    out ? [from, to, out[0], out[1]] : [from, to],
    out ? [0, 1, 1, 0] : [0, 1],
    { clamp: true },
  );
  return (
    <motion.g className={className} style={{ opacity }}>
      {children}
    </motion.g>
  );
}

/** Smooth the raw scroll value a little so wheel steps do not jump. */
function useSmooth(progress: MotionValue<number>) {
  return useSpring(progress, { stiffness: 220, damping: 36, mass: 0.6, restDelta: 0.0005 });
}

/** Shared SVG shell: fixed viewBox, mono annotations whose size steps up on small screens. */
export function Sheet({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      aria-hidden="true"
      focusable="false"
      className={cn("block w-full overflow-hidden font-mono text-[19px] sm:text-[16px] lg:text-[12.5px]", className)}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

/* ------------------------------------------------------------------------------------------------ */
/* 1. Causal and responsible AI: a rare severe record traced through a causal graph, then a what-if.  */
/* ------------------------------------------------------------------------------------------------ */

const TABLE = { x: 20, y: 76, w: 132, row: 24, rows: 12 };
const RARE_ROW = 7;
/** Deterministic cell lengths, so the table reads as data without pretending to be any. */
const CELL = (r: number, c: number) => 8 + ((r * 7 + c * 13 + r * c * 3) % 17);
const FACTORS = [
  { label: "Roadway", cy: 136, weight: 5 },
  { label: "Behavior", cy: 232, weight: 3 },
  { label: "Environment", cy: 328, weight: 1.75 },
];
const NODE = { x: 236, w: 150, h: 42 };
const SEV = { x: 430, w: 116, cy: 232, h: 42 };

export function CausalProp({ progress, className }: PropDrawingProps) {
  const p = useSmooth(progress);
  const rareFill = useSpan(p, 0.04, 0.16);
  const sevFill = useSpan(p, 0.5, 0.6);
  const sevInk = useTransform(sevFill, [0, 1], [1, 0]);
  const rowY = TABLE.y + RARE_ROW * TABLE.row;
  const fromX = TABLE.x + TABLE.w;
  const fromY = rowY + TABLE.row / 2;

  return (
    <Sheet className={className}>
      {/* Table of crash records */}
      <text x={TABLE.x} y={52} className="fill-ink-3">
        Crash records
      </text>
      <rect
        x={TABLE.x}
        y={TABLE.y - 8}
        width={TABLE.w}
        height={TABLE.rows * TABLE.row + 8}
        className="fill-none stroke-line-strong"
        strokeWidth={1.25}
      />
      <motion.rect
        x={TABLE.x}
        y={rowY}
        width={TABLE.w}
        height={TABLE.row}
        className="fill-paint"
        style={{ opacity: rareFill }}
      />
      {Array.from({ length: TABLE.rows }, (_, r) => {
        const y = TABLE.y + r * TABLE.row + TABLE.row / 2;
        const rare = r === RARE_ROW;
        return (
          <g key={r}>
            {r > 0 ? (
              <line
                x1={TABLE.x}
                x2={TABLE.x + TABLE.w}
                y1={TABLE.y + r * TABLE.row}
                y2={TABLE.y + r * TABLE.row}
                className="stroke-line-strong"
                strokeOpacity={0.45}
              />
            ) : null}
            {[0, 1, 2, 3].map((c) => (
              <line
                key={c}
                x1={TABLE.x + 10 + c * 31}
                x2={TABLE.x + 10 + c * 31 + CELL(r, c)}
                y1={y}
                y2={y}
                className={rare ? "stroke-ink" : "stroke-ink-3"}
                strokeWidth={2}
              />
            ))}
          </g>
        );
      })}
      <Fade p={p} from={0.08} to={0.18}>
        <text x={TABLE.x} y={TABLE.y + TABLE.rows * TABLE.row + 30} className="fill-paint-ink">
          Severe and rare
        </text>
      </Fade>

      {/* Record to factors */}
      {FACTORS.map((f, i) => (
        <Draw
          key={f.label}
          p={p}
          from={0.14 + i * 0.05}
          to={0.3 + i * 0.05}
          d={`M${fromX} ${fromY} C ${fromX + 44} ${fromY}, ${NODE.x - 44} ${f.cy}, ${NODE.x} ${f.cy}`}
          className="stroke-paint-ink"
          strokeWidth={1.5}
        />
      ))}

      {/* Factors to severity, width as attribution */}
      {FACTORS.map((f, i) => (
        <Draw
          key={f.label}
          p={p}
          from={0.32 + i * 0.04}
          to={0.5 + i * 0.04}
          d={`M${NODE.x + NODE.w} ${f.cy} C ${NODE.x + NODE.w + 26} ${f.cy}, ${SEV.x - 26} ${SEV.cy}, ${SEV.x} ${SEV.cy}`}
          className="stroke-ink"
          strokeWidth={f.weight}
        />
      ))}

      {FACTORS.map((f) => (
        <g key={f.label}>
          <rect
            x={NODE.x}
            y={f.cy - NODE.h / 2}
            width={NODE.w}
            height={NODE.h}
            rx={4}
            className="fill-surface stroke-ink-2"
            strokeWidth={1.5}
          />
          <text x={NODE.x + NODE.w / 2} y={f.cy} dy="0.35em" textAnchor="middle" className="fill-ink">
            {f.label}
          </text>
        </g>
      ))}

      {/* Severity: the prediction, filled once it is explained */}
      <rect
        x={SEV.x}
        y={SEV.cy - SEV.h / 2}
        width={SEV.w}
        height={SEV.h}
        rx={4}
        className="fill-surface stroke-ink"
        strokeWidth={2}
      />
      <motion.rect
        x={SEV.x}
        y={SEV.cy - SEV.h / 2}
        width={SEV.w}
        height={SEV.h}
        rx={4}
        className="fill-paint stroke-paint"
        strokeWidth={2}
        style={{ opacity: sevFill }}
      />
      <motion.text
        x={SEV.x + SEV.w / 2}
        y={SEV.cy}
        dy="0.35em"
        textAnchor="middle"
        className="fill-ink"
        style={{ opacity: sevInk }}
      >
        Severity
      </motion.text>
      <motion.text
        x={SEV.x + SEV.w / 2}
        y={SEV.cy}
        dy="0.35em"
        textAnchor="middle"
        className="fill-on-paint"
        style={{ opacity: sevFill }}
      >
        Severity
      </motion.text>

      {/* The what-if: change the speed limit, ask what the severity would have been */}
      <Fade p={p} from={0.62} to={0.7}>
        <rect
          x={NODE.x}
          y={40 - NODE.h / 2}
          width={NODE.w}
          height={NODE.h}
          rx={4}
          className="fill-surface stroke-paint-ink"
          strokeWidth={1.5}
          strokeDasharray="5 5"
        />
        <text x={NODE.x + NODE.w / 2} y={40} dy="0.35em" textAnchor="middle" className="fill-paint-ink">
          Speed limit
        </text>
      </Fade>
      <Draw
        p={p}
        from={0.66}
        to={0.74}
        d={`M${NODE.x + NODE.w / 2} ${40 + NODE.h / 2} L ${NODE.x + NODE.w / 2} ${FACTORS[0].cy - NODE.h / 2 - 6}`}
        className="stroke-paint-ink"
        strokeWidth={1.5}
        strokeDasharray="4 5"
      />
      <Fade p={p} from={0.7} to={0.74}>
        <path
          d={`M${NODE.x + NODE.w / 2 - 5} ${FACTORS[0].cy - NODE.h / 2 - 10} l5 6 l5 -6`}
          className="fill-none stroke-paint-ink"
          strokeWidth={1.5}
        />
      </Fade>
      <Draw
        p={p}
        from={0.72}
        to={0.82}
        d={`M${SEV.x + SEV.w / 2} ${SEV.cy + SEV.h / 2} L ${SEV.x + SEV.w / 2} ${328 - SEV.h / 2 - 6}`}
        className="stroke-paint-ink"
        strokeWidth={1.5}
        strokeDasharray="4 5"
      />
      <Fade p={p} from={0.78} to={0.86}>
        <rect
          x={SEV.x}
          y={328 - SEV.h / 2}
          width={SEV.w}
          height={SEV.h}
          rx={4}
          className="fill-surface stroke-paint-ink"
          strokeWidth={1.5}
          strokeDasharray="5 5"
        />
        <text x={SEV.x + SEV.w / 2} y={328} dy="0.35em" textAnchor="middle" className="fill-paint-ink">
          What if
        </text>
      </Fade>
    </Sheet>
  );
}

/* ------------------------------------------------------------------------------------------------ */
/* 2. Emerging vehicle and computing technologies: an AV with its sensors, a roadside model, hex cells */
/* ------------------------------------------------------------------------------------------------ */

const ROAD2 = { top: 132, bottom: 220 };
const LANE2 = 198;
const HEX_R = 21;
const HEX_W = Math.sqrt(3) * HEX_R;
const HEX_ROWS = [270, 301.5, 333, 364.5];
const HEX_COLS = 15;

function hexPath(cx: number, cy: number, r: number) {
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  });
  return `M${pts.join(" L")} Z`;
}
const hexCenter = (row: number, col: number) => ({
  x: 16 + col * HEX_W + (row % 2 ? HEX_W / 2 : 0),
  y: HEX_ROWS[row],
});

/** Cells that collect crash reports, with how many marks each one holds (a picture, not data). */
const HOT: { row: number; col: number; n: number }[] = [
  { row: 0, col: 4, n: 2 },
  { row: 0, col: 9, n: 1 },
  { row: 1, col: 5, n: 4 },
  { row: 1, col: 9, n: 3 },
  { row: 1, col: 12, n: 1 },
  { row: 2, col: 5, n: 2 },
  { row: 2, col: 10, n: 2 },
  { row: 3, col: 2, n: 1 },
];
const MARK_OFFSETS = [
  [-6, -5],
  [6, 4],
  [-4, 7],
  [7, -6],
];

export function VehicleProp({ progress, className }: PropDrawingProps) {
  const p = useSmooth(progress);
  const carX = useTransform(p, [0, 0.55], [0, 250], { clamp: true });
  const level = useTransform(p, [0.05, 0.6], [0, 200], { clamp: true });
  const levelScale = useTransform(level, [0, 200], [0, 1]);
  const levelX = useTransform(level, (v) => 24 + v);
  const chip = { x: 452, y: 70 };

  return (
    <Sheet className={className}>
      {/* SAE automation level ruler */}
      <text x={20} y={30} className="fill-ink-3">
        SAE automation level
      </text>
      <line x1={24} x2={224} y1={62} y2={62} className="stroke-line-strong" strokeWidth={1.5} />
      <motion.line
        x1={24}
        x2={224}
        y1={62}
        y2={62}
        className="stroke-paint-ink"
        strokeWidth={3}
        strokeLinecap="butt"
        style={{ scaleX: levelScale, originX: 0 }}
      />
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <g key={n}>
          <line x1={24 + n * 40} x2={24 + n * 40} y1={56} y2={68} className="stroke-ink-3" strokeWidth={1.5} />
          <text x={24 + n * 40} y={92} textAnchor="middle" className="fill-ink-2">
            {n}
          </text>
        </g>
      ))}
      <motion.path d="M0 0 l-6 -10 l12 0 z" className="fill-paint stroke-paint-ink" style={{ x: levelX, y: 52 }} />

      {/* Roadside unit with an on-device model */}
      <text x={chip.x} y={30} textAnchor="middle" className="fill-ink-3">
        On-device model
      </text>
      <line x1={chip.x} x2={chip.x} y1={chip.y + 20} y2={ROAD2.top - 4} className="stroke-ink-3" strokeWidth={1.5} strokeDasharray="3 4" />
      {[-12, 0, 12].map((d) => (
        <g key={d}>
          <line x1={chip.x + d} x2={chip.x + d} y1={chip.y - 26} y2={chip.y - 20} className="stroke-ink-2" strokeWidth={2} />
          <line x1={chip.x + d} x2={chip.x + d} y1={chip.y + 20} y2={chip.y + 26} className="stroke-ink-2" strokeWidth={2} />
          <line x1={chip.x - 26} x2={chip.x - 20} y1={chip.y + d} y2={chip.y + d} className="stroke-ink-2" strokeWidth={2} />
          <line x1={chip.x + 20} x2={chip.x + 26} y1={chip.y + d} y2={chip.y + d} className="stroke-ink-2" strokeWidth={2} />
        </g>
      ))}
      <rect x={chip.x - 20} y={chip.y - 20} width={40} height={40} rx={4} className="fill-surface stroke-ink" strokeWidth={2} />
      <rect x={chip.x - 9} y={chip.y - 9} width={18} height={18} rx={2} className="fill-paint" />

      {/* Road */}
      <line x1={0} x2={VIEW_W} y1={ROAD2.top} y2={ROAD2.top} className="stroke-ink-2" strokeWidth={2} />
      <line x1={0} x2={VIEW_W} y1={ROAD2.bottom} y2={ROAD2.bottom} className="stroke-ink-2" strokeWidth={2} />
      <line
        x1={0}
        x2={VIEW_W}
        y1={(ROAD2.top + ROAD2.bottom) / 2}
        y2={(ROAD2.top + ROAD2.bottom) / 2}
        className="stroke-paint-ink"
        strokeWidth={2}
        strokeDasharray="14 12"
      />

      {/* Signal from the roadside unit to the vehicle, once it is in range */}
      {[0, 1, 2].map((i) => (
        <Draw
          key={i}
          p={p}
          from={0.42 + i * 0.04}
          to={0.52 + i * 0.04}
          d={`M${chip.x - 34 - i * 16} ${chip.y + 30 + i * 8} A ${48 + i * 18} ${48 + i * 18} 0 0 1 ${chip.x - 8 - i * 4} ${chip.y + 48 + i * 18}`}
          className="stroke-paint-ink"
          strokeWidth={1.75}
        />
      ))}

      {/* The vehicle with its sensor footprint */}
      <motion.g style={{ x: carX }}>
        <Fade p={p} from={0.02} to={0.12}>
          <path
            d={`M104 ${LANE2} L 236 ${LANE2 - 30} A 136 136 0 0 1 236 ${LANE2 + 30} Z`}
            className="fill-paint stroke-paint-ink"
            fillOpacity={0.14}
            strokeWidth={1.25}
          />
          <circle cx={72} cy={LANE2} r={50} className="fill-none stroke-paint-ink" strokeWidth={1.25} strokeDasharray="3 5" />
        </Fade>
        <rect x={40} y={LANE2 - 15} width={64} height={30} rx={7} className="fill-surface stroke-ink" strokeWidth={2} />
        <line x1={84} x2={84} y1={LANE2 - 11} y2={LANE2 + 11} className="stroke-ink" strokeWidth={1.5} />
        <circle cx={66} cy={LANE2} r={4} className="fill-paint" />
      </motion.g>

      {/* Crashes pooled into hexagonal cells */}
      {HEX_ROWS.map((_, row) =>
        Array.from({ length: HEX_COLS }, (_, col) => {
          const c = hexCenter(row, col);
          if (c.x > VIEW_W + HEX_R) return null;
          return (
            <path
              key={`${row}-${col}`}
              d={hexPath(c.x, c.y, HEX_R)}
              className="fill-none stroke-line-strong"
              strokeOpacity={0.5}
              strokeWidth={1}
            />
          );
        }),
      )}
      {HOT.map((h, i) => {
        const c = hexCenter(h.row, h.col);
        return (
          <g key={`${h.row}-${h.col}`}>
            <Fade p={p} from={0.6 + i * 0.02} to={0.7 + i * 0.02}>
              <path
                d={hexPath(c.x, c.y, HEX_R - 1)}
                className="fill-paint stroke-paint-ink"
                fillOpacity={0.25 + h.n * 0.17}
                strokeWidth={1.25}
              />
            </Fade>
            <Fade p={p} from={0.3 + i * 0.025} to={0.36 + i * 0.025}>
              {MARK_OFFSETS.slice(0, h.n).map(([dx, dy], k) => (
                <path
                  key={k}
                  d={`M${c.x + dx - 3} ${c.y + dy - 3} l6 6 M${c.x + dx + 3} ${c.y + dy - 3} l-6 6`}
                  className="stroke-ink"
                  strokeWidth={1.75}
                />
              ))}
            </Fade>
          </g>
        );
      })}
      <text x={20} y={420} className="fill-ink-3">
        Crash reports, pooled by cell
      </text>
    </Sheet>
  );
}

/* ------------------------------------------------------------------------------------------------ */
/* 3. Safe System and vulnerable road users: five layers around one person at a crossing.             */
/* ------------------------------------------------------------------------------------------------ */

const PED = { x: 220, y: 272 };
const ROAD3 = { top: 168, bottom: 312 };
/** Outer to inner. `ly` is where each label sits; the leader starts on the ring at that height. */
const LAYERS = [
  { label: "Safe roads", r: 124, ly: 156 },
  { label: "Safe speeds", r: 102, ly: 196 },
  { label: "Safe vehicles", r: 80, ly: 234 },
  { label: "Safe road users", r: 58, ly: 272 },
  { label: "Post-crash care", r: 36, ly: 306 },
];
const LABEL_X = 372;
const ROAD3_END = 352;
const HOLD = 2; // the third layer stops the error

export function SafeSystemProp({ progress, className }: PropDrawingProps) {
  const p = useSmooth(progress);
  const carX = useTransform(p, [0, 0.5], [-90, 0], { clamp: true });
  const holdR = LAYERS[HOLD].r;
  const tipX = PED.x - holdR - 6;

  return (
    <Sheet className={className}>
      {/* Road with a marked crossing, broken off before the label column like a plan detail */}
      <line x1={0} x2={ROAD3_END} y1={ROAD3.top} y2={ROAD3.top} className="stroke-ink-2" strokeWidth={2} />
      <line x1={0} x2={ROAD3_END} y1={ROAD3.bottom} y2={ROAD3.bottom} className="stroke-ink-2" strokeWidth={2} />
      <line
        x1={0}
        x2={ROAD3_END}
        y1={(ROAD3.top + ROAD3.bottom) / 2}
        y2={(ROAD3.top + ROAD3.bottom) / 2}
        className="stroke-paint-ink"
        strokeWidth={2}
        strokeDasharray="14 12"
        strokeOpacity={0.55}
      />
      <path
        d={`M${ROAD3_END - 6} ${ROAD3.top - 10} L ${ROAD3_END + 6} ${ROAD3.top + 10} M${ROAD3_END - 6} ${ROAD3.bottom - 10} L ${ROAD3_END + 6} ${ROAD3.bottom + 10}`}
        className="fill-none stroke-ink-3"
        strokeWidth={1.5}
      />
      {Array.from({ length: 8 }, (_, i) => (
        <rect
          key={i}
          x={PED.x - 26}
          y={ROAD3.top + 6 + i * 17.5}
          width={52}
          height={9}
          className="fill-ink-3"
          fillOpacity={0.28}
        />
      ))}

      {/* The layers */}
      {LAYERS.map((l, i) => {
        const dy = l.ly - PED.y;
        const px = PED.x + Math.sqrt(Math.max(0, l.r * l.r - dy * dy));
        const held = i === HOLD;
        return (
          <g key={l.label}>
            <Draw
              as="circle"
              p={p}
              from={0.06 + i * 0.07}
              to={0.2 + i * 0.07}
              cx={PED.x}
              cy={PED.y}
              r={l.r}
              transform={`rotate(-90 ${PED.x} ${PED.y})`}
              className={held ? "stroke-ink" : "stroke-ink-2"}
              strokeWidth={held ? 2.5 : 1.5}
            />
            <Fade p={p} from={0.12 + i * 0.07} to={0.22 + i * 0.07}>
              <path d={`M${px} ${l.ly} L ${LABEL_X - 8} ${l.ly}`} className="fill-none stroke-ink-3" strokeWidth={1} />
              <circle cx={px} cy={l.ly} r={2.5} className="fill-ink-2" />
              <text x={LABEL_X} y={l.ly} dy="0.35em" className="fill-ink-2">
                {l.label}
              </text>
            </Fade>
          </g>
        );
      })}

      {/* The person crossing */}
      <g transform={`translate(${PED.x} ${PED.y})`}>
        <circle cx={2} cy={-17} r={5} className="fill-ink" />
        <path
          d="M1 -10 L -2 4 M -2 4 L -9 17 M -2 4 L 7 15 M 0 -7 L -8 1 M 0 -7 L 9 -1"
          className="fill-none stroke-ink"
          strokeWidth={3.5}
        />
      </g>

      {/* The vehicle and its error: through two layers, stopped by the third */}
      <motion.g style={{ x: carX }}>
        <rect x={16} y={PED.y - 15} width={64} height={30} rx={7} className="fill-surface stroke-ink" strokeWidth={2} />
        <line x1={60} x2={60} y1={PED.y - 11} y2={PED.y + 11} className="stroke-ink" strokeWidth={1.5} />
      </motion.g>
      <Draw
        p={p}
        from={0.5}
        to={0.66}
        d={`M${86} ${PED.y} L ${tipX} ${PED.y}`}
        className="stroke-paint-ink"
        strokeWidth={3}
        strokeDasharray="8 6"
      />
      {[0, 1].map((i) => (
        <Fade key={i} p={p} from={0.54 + i * 0.04} to={0.6 + i * 0.04}>
          <path
            d={`M${PED.x - LAYERS[i].r - 5} ${PED.y - 13} l10 10 M${PED.x - LAYERS[i].r + 5} ${PED.y - 13} l-10 10`}
            className="fill-none stroke-paint-ink"
            strokeWidth={2}
          />
        </Fade>
      ))}
      <Fade p={p} from={0.64} to={0.7}>
        <path
          d={`M${tipX - 8} ${PED.y - 8} L ${tipX} ${PED.y} L ${tipX - 8} ${PED.y + 8}`}
          className="fill-none stroke-paint-ink"
          strokeWidth={3}
        />
        <line
          x1={PED.x - holdR}
          x2={PED.x - holdR}
          y1={PED.y - 16}
          y2={PED.y + 16}
          className="stroke-paint"
          strokeWidth={6}
        />
      </Fade>
      <Fade p={p} from={0.68} to={0.78}>
        <text x={20} y={120} className="fill-paint-ink">
          One layer fails, the next holds
        </text>
        <path d={`M${110} ${128} L ${110} ${PED.y - 24}`} className="fill-none stroke-paint-ink" strokeWidth={1} strokeDasharray="2 4" />
      </Fade>
    </Sheet>
  );
}

/* ------------------------------------------------------------------------------------------------ */
/* 4. Decision-support tools: data layers, exploded, join into one map that points to one segment.   */
/* ------------------------------------------------------------------------------------------------ */

const PLATE = { cx: 362, hw: 142, hh: 60 };
const MERGED_Y = 334;
/** Top to bottom when exploded. */
const LAYERS4 = [
  { key: "crash", label: "Crash records", y: 92 },
  { key: "speed", label: "Operating speed", y: 172 },
  { key: "weather", label: "Weather", y: 252 },
  { key: "road", label: "Roadway inventory", y: 332 },
] as const;
type LayerKey = (typeof LAYERS4)[number]["key"];

/** Plan coordinates (0 to 100 square) to the isometric plate. */
const PLATE_MATRIX = `matrix(${PLATE.hw / 100} ${PLATE.hh / 100} ${-PLATE.hw / 100} ${PLATE.hh / 100} ${PLATE.cx} ${-PLATE.hh})`;
const ROAD_MAIN = "M0 58 L 34 54 L 62 30 L 100 24";
const ROAD_BRANCH = "M34 54 L 48 100";
/** A plan point (0 to 100) on the merged plate, in sheet coordinates. */
const onMerged = (u: number, v: number) =>
  `${PLATE.cx + ((u - v) * PLATE.hw) / 100} ${MERGED_Y - PLATE.hh + ((u + v) * PLATE.hh) / 100}`;
const HOT_SEGMENT_D = `M${onMerged(34, 54)} L ${onMerged(62, 30)}`;

function PlateContent({ k }: { k: LayerKey }) {
  if (k === "road")
    return (
      <>
        <path d={ROAD_MAIN} className="fill-none stroke-ink" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
        <path d={ROAD_BRANCH} className="fill-none stroke-ink" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      </>
    );
  if (k === "speed")
    return (
      <>
        <path d={ROAD_MAIN} className="fill-none stroke-ink-3" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        {[6, 14, 22, 30, 40, 48, 56, 66, 76, 86, 94].map((u, i) => {
          const len = 4 + ((i * 5) % 9);
          const v = u < 34 ? 58 - (u / 34) * 4 : u < 62 ? 54 - ((u - 34) / 28) * 24 : 30 - ((u - 62) / 38) * 6;
          return (
            <line
              key={u}
              x1={u}
              x2={u}
              y1={v}
              y2={v - len}
              className="stroke-paint-ink"
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </>
    );
  if (k === "weather")
    return (
      <>
        {Array.from({ length: 22 }, (_, i) => {
          const u = 8 + ((i * 37) % 86);
          const v = 6 + ((i * 53) % 84);
          return (
            <line
              key={i}
              x1={u}
              y1={v}
              x2={u + 3}
              y2={v + 6}
              className="stroke-ink-3"
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </>
    );
  return (
    <>
      {[
        [12, 56],
        [26, 55],
        [40, 49],
        [45, 45],
        [52, 39],
        [57, 35],
        [48, 60],
        [80, 27],
        [91, 25],
      ].map(([u, v], i) => (
        <circle key={i} cx={u} cy={v} r={2.2} className="fill-ink" />
      ))}
    </>
  );
}

function Plate({
  k,
  label,
  y,
  merge,
  labelFade,
}: {
  k: LayerKey;
  label: string;
  y: number;
  merge: MotionValue<number>;
  labelFade: MotionValue<number>;
}) {
  const ty = useTransform(merge, [0, 1], [y, MERGED_Y]);
  // Upper plates are opaque while apart and turn see-through as they settle, so every layer shows on the map.
  const fill = useTransform(merge, [0.55, 1], [k === "road" ? 1 : 0.94, k === "road" ? 1 : 0], { clamp: true });
  return (
    <motion.g style={{ y: ty }}>
      <motion.path
        d={`M${PLATE.cx - PLATE.hw} 0 L ${PLATE.cx} ${-PLATE.hh} L ${PLATE.cx + PLATE.hw} 0 L ${PLATE.cx} ${PLATE.hh} Z`}
        className="fill-surface stroke-ink-2"
        strokeWidth={1.5}
        style={{ fillOpacity: fill }}
      />
      <g transform={PLATE_MATRIX}>
        <PlateContent k={k} />
      </g>
      <motion.text
        x={PLATE.cx - PLATE.hw - 14}
        y={0}
        dy="0.35em"
        textAnchor="end"
        className="fill-ink-2"
        style={{ opacity: labelFade }}
      >
        {label}
      </motion.text>
    </motion.g>
  );
}

export function DecisionProp({ progress, className }: PropDrawingProps) {
  const p = useSmooth(progress);
  const merge = useSpan(p, 0.12, 0.48);
  const labelFade = useTransform(merge, [0, 0.4], [1, 0], { clamp: true });

  return (
    <Sheet className={className}>
      {[...LAYERS4].reverse().map((l) => (
        <Plate key={l.key} k={l.key} label={l.label} y={l.y} merge={merge} labelFade={labelFade} />
      ))}

      {/* The joined map: one segment stands out */}
      <Draw p={p} from={0.52} to={0.64} d={HOT_SEGMENT_D} className="stroke-paint" strokeWidth={7} />
      <Fade p={p} from={0.48} to={0.58}>
        <text x={PLATE.cx - PLATE.hw - 14} y={MERGED_Y} dy="0.35em" textAnchor="end" className="fill-ink-2">
          One map
        </text>
      </Fade>

      {/* A guide sign points at it */}
      <Fade p={p} from={0.64} to={0.76}>
        <SignPanel x={214} y={128} />
      </Fade>
    </Sheet>
  );
}

/** A small guide sign: green panel, white inset border, bold down arrow, display type. */
function SignPanel({ x, y }: { x: number; y: number }) {
  // Hot segment midpoint on the merged plate, in sheet coordinates.
  const mu = 48;
  const mv = 42;
  const tx = PLATE.cx + ((mu - mv) * PLATE.hw) / 100;
  const ty = MERGED_Y - PLATE.hh + ((mu + mv) * PLATE.hh) / 100;
  return (
    <g>
      <line x1={tx} x2={tx} y1={y + 70} y2={ty - 10} className="stroke-ink-2" strokeWidth={1.5} strokeDasharray="3 4" />
      <rect x={x} y={y} width={322} height={70} rx={10} className="fill-sign" />
      <rect x={x + 6} y={y + 6} width={310} height={58} rx={6} className="fill-none stroke-sign-ink" strokeWidth={2} />
      <path
        d={`M${x + 34} ${y + 18} L ${x + 34} ${y + 50} M ${x + 22} ${y + 38} L ${x + 34} ${y + 51} L ${x + 46} ${y + 38}`}
        className="fill-none stroke-sign-ink"
        strokeWidth={5}
      />
      <text x={x + 62} y={y + 35} dy="0.35em" className="fill-sign-ink font-display text-[32px] font-semibold">
        Safety improvement
      </text>
    </g>
  );
}

export const THRUST_PROPS = [CausalProp, VehicleProp, SafeSystemProp, DecisionProp];
