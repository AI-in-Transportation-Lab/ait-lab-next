"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import { Chip } from "@/components/ui/chip";
import { RouteShield } from "@/components/ui/route-shield";
import { SponsorTag } from "@/components/ui/sponsor-tag";
import { StatusTag } from "@/components/ui/status-tag";
import { cn } from "@/lib/cn";
import { sponsorColor } from "@/lib/sponsor-colors";
import { legendKey, timelineSponsors, type TimelineProject } from "@/lib/timeline";

type LaneTimelineProps = {
  projects: TimelineProject[];
  /** The year drawn as the current-year marker. Defaults to the client's year, read after mount. */
  nowYear?: number;
};

const LANE_H = 6;
const LANE_GAP = 2.5;
const PITCH = LANE_H + LANE_GAP;
const PAD_TOP = 26;
const PAD_X = 10;
const AXIS_H = 34;
const TIP_W = 320;

const MONO = "var(--font-overpass-mono), ui-monospace, monospace";

function initials(name: string): string {
  const words = name.split(/[\s/]+/).filter((w) => /^[A-Za-z]/.test(w) && !/^(of|for|the|and)$/i.test(w));
  if (words.length === 1) return words[0].replace(/[^A-Za-z]/g, "").slice(0, 4).toUpperCase();
  return words
    .map((w) => w[0])
    .join("")
    .slice(0, 4)
    .toUpperCase();
}

function dateRange(p: TimelineProject) {
  return p.startLabel === p.endLabel ? p.startLabel : `${p.startLabel} to ${p.endLabel}`;
}

function projectName(p: TimelineProject) {
  return p.number ? `${p.number}, ${p.title}` : p.title;
}

function describe(p: TimelineProject) {
  return `${projectName(p)}. ${p.sponsor}. ${dateRange(p)}. ${p.status === "ongoing" ? "Ongoing" : "Completed"}.`;
}

const subscribeMotion = (cb: () => void) => {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const reducedSnapshot = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const noopSubscribe = () => () => {};
const clientNowSnapshot = () => {
  const d = new Date();
  return d.getFullYear() + d.getMonth() / 12;
};
const serverNowSnapshot = () => null;

function useReducedMotion() {
  return useSyncExternalStore(subscribeMotion, reducedSnapshot, () => false);
}

/**
 * All funded projects as thin lanes, one per project, from start to end date and colored by sponsor.
 * The legend filters. Hover or focus shows details, a click opens the project. One tab stop, arrow
 * keys step through the lanes. Below 768px the same data is a list grouped by start year.
 */
export function LaneTimeline({ projects, nowYear }: LaneTimelineProps) {
  const sponsors = useMemo(() => timelineSponsors(projects), [projects]);
  const mainKeys = useMemo(() => new Set(sponsors.map((s) => s.key)), [sponsors]);
  const keyOf = useCallback((p: TimelineProject) => legendKey(p.sponsorKey, mainKeys), [mainKeys]);

  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const isOn = useCallback((p: TimelineProject) => selected.size === 0 || selected.has(keyOf(p)), [selected, keyOf]);
  const visible = useMemo(() => projects.filter(isOn), [projects, isOn]);

  const toggle = (key: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      // Everything selected is the same as nothing selected.
      return next.size === sponsors.length ? new Set() : next;
    });

  const range = useMemo(() => {
    if (projects.length === 0) return { first: 0, last: 0 };
    return {
      first: Math.floor(Math.min(...projects.map((p) => p.start))),
      last: Math.floor(Math.max(...projects.map((p) => p.end))),
    };
  }, [projects]);

  const summary =
    projects.length === 0
      ? "No funded projects."
      : `${projects.length} funded projects from ${range.first} to ${range.last}.`;

  return (
    <div>
      <p className="sr-only">{summary}</p>

      <div role="group" aria-label="Filter by sponsor" className="flex flex-wrap gap-2">
        <Chip pressed={selected.size === 0} count={projects.length} onClick={() => setSelected(new Set())}>
          All
        </Chip>
        {sponsors.map((s) => (
          <Chip key={s.key} pressed={selected.has(s.key)} count={s.count} onClick={() => toggle(s.key)}>
            <span className="inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-[2px] ring-1 ring-bg"
                style={{ backgroundColor: s.color }}
              />
              {s.name}
            </span>
          </Chip>
        ))}
      </div>
      <p className="sr-only" aria-live="polite">
        {visible.length === projects.length
          ? `Showing all ${projects.length} projects.`
          : `Showing ${visible.length} of ${projects.length} projects.`}
      </p>

      <div className="mt-6 max-md:hidden">
        <Chart projects={projects} isOn={isOn} keyOf={keyOf} nowYear={nowYear} range={range} summary={summary} />
      </div>

      <div className="mt-2 md:hidden">
        <YearList projects={projects} isOn={isOn} filtered={selected.size > 0} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Desktop chart                                                                             */
/* ----------------------------------------------------------------------------------------- */

type ChartProps = {
  projects: TimelineProject[];
  isOn: (p: TimelineProject) => boolean;
  keyOf: (p: TimelineProject) => string;
  nowYear?: number;
  range: { first: number; last: number };
  summary: string;
};

function Chart({ projects, isOn, keyOf, nowYear, range, summary }: ChartProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef<(SVGAElement | null)[]>([]);
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  // Null on the server and during hydration, the real date after. Never a mismatch.
  const clientNow = useSyncExternalStore(noopSubscribe, clientNowSnapshot, serverNowSnapshot);
  const now = nowYear ?? clientNow;
  const [armed, setArmed] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [focused, setFocused] = useState<{ i: number; keyboard: boolean } | null>(null);
  const [rover, setRover] = useState(0);
  const [announce, setAnnounce] = useState("");

  // Width of the box, measured. The SVG draws in CSS pixels so text stays crisp.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(Math.round(el.getBoundingClientRect().width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Draw in once when the chart enters the viewport. Under reduced motion lanes are simply there.
  useEffect(() => {
    if (reduced) return;
    const el = wrapRef.current;
    if (!el) return;
    setArmed(true);
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setDrawn(true);
          io.disconnect();
        }
      },
      { threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduced]);

  const first = range.first;
  const lastEdge = Math.max(range.last + 1, now !== null ? Math.ceil(now) : 0);
  const innerW = Math.max(0, width - PAD_X * 2);
  const x = (t: number) => PAD_X + ((t - first) / (lastEdge - first)) * innerW;
  const height = PAD_TOP + projects.length * PITCH + AXIS_H;
  const years: number[] = [];
  for (let y = first; y <= lastEdge; y++) years.push(y);
  const labelEvery = innerW / years.length < 34 ? 2 : 1;

  const visibleIdx = useMemo(() => projects.flatMap((p, i) => (isOn(p) ? [i] : [])), [projects, isOn]);
  // The roving stop must always be a visible lane.
  const stop = visibleIdx.includes(rover) ? rover : (visibleIdx[0] ?? 0);

  const focusLane = (i: number) => {
    setRover(i);
    linkRefs.current[i]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<SVGGElement>) => {
    if (visibleIdx.length === 0) return;
    const pos = Math.max(0, visibleIdx.indexOf(stop));
    let next = pos;
    switch (e.key) {
      case "ArrowDown":
      case "ArrowRight":
        next = Math.min(visibleIdx.length - 1, pos + 1);
        break;
      case "ArrowUp":
      case "ArrowLeft":
        next = Math.max(0, pos - 1);
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = visibleIdx.length - 1;
        break;
      case "PageDown":
        next = Math.min(visibleIdx.length - 1, pos + 10);
        break;
      case "PageUp":
        next = Math.max(0, pos - 10);
        break;
      default:
        return;
    }
    e.preventDefault();
    focusLane(visibleIdx[next]);
  };

  const active = hover ?? focused?.i ?? null;
  const activeProject = active !== null ? projects[active] : null;
  const barX = (p: TimelineProject) => x(p.start);
  const barW = (p: TimelineProject) => Math.max(3, x(p.end) - x(p.start));

  // Tooltip position: under the lane, or above it near the bottom.
  let tip: { left: number; top: number } | null = null;
  if (activeProject && active !== null && width > 0) {
    const mid = barX(activeProject) + barW(activeProject) / 2;
    const left = Math.min(Math.max(mid - TIP_W / 2, 0), Math.max(0, width - TIP_W));
    const laneY = PAD_TOP + active * PITCH;
    const below = active < projects.length * 0.82;
    tip = { left, top: below ? laneY + PITCH + 10 : laneY - 10 };
  }
  const tipBelow = active !== null && active < projects.length * 0.82;

  return (
    <figure className="m-0">
      <div ref={wrapRef} className="relative" style={{ minHeight: height }}>
        {width > 0 ? (
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="group"
            aria-label={`Lane timeline. ${summary} Use the arrow keys to move between projects and Enter to open one.`}
            className="block overflow-visible"
          >
            {/* Year grid and labels */}
            {years.map((y, k) => (
              <g key={y}>
                <line
                  x1={x(y)}
                  x2={x(y)}
                  y1={PAD_TOP - 6}
                  y2={height - AXIS_H}
                  stroke="var(--line)"
                  strokeWidth={1}
                />
                {k % labelEvery === 0 && y < lastEdge ? (
                  <text
                    x={x(y) + 4}
                    y={height - AXIS_H + 20}
                    fill="var(--ink-3)"
                    fontFamily={MONO}
                    fontSize={12}
                    style={{ fontVariantNumeric: "tabular-nums lining-nums" }}
                  >
                    {y}
                  </text>
                ) : null}
              </g>
            ))}
            <line
              x1={PAD_X}
              x2={width - PAD_X}
              y1={height - AXIS_H}
              y2={height - AXIS_H}
              stroke="var(--line-strong)"
              strokeWidth={1}
            />

            {/* Current year marker */}
            {now !== null && now >= first && now <= lastEdge ? (
              <g aria-hidden="true">
                <line
                  x1={x(now)}
                  x2={x(now)}
                  y1={PAD_TOP - 8}
                  y2={height - AXIS_H}
                  stroke="var(--paint-ink)"
                  strokeWidth={1.5}
                  strokeDasharray="5 4"
                />
                <text
                  x={x(now) + (x(now) > width - 70 ? -6 : 6)}
                  y={PAD_TOP - 12}
                  textAnchor={x(now) > width - 70 ? "end" : "start"}
                  fill="var(--paint-ink)"
                  fontFamily={MONO}
                  fontSize={12}
                  fontWeight={500}
                  style={{ fontVariantNumeric: "tabular-nums lining-nums" }}
                >
                  {`Now, ${Math.floor(now)}`}
                </text>
              </g>
            ) : null}

            {/* Lanes */}
            <g onKeyDown={onKeyDown}>
              {projects.map((p, i) => {
                const on = isOn(p);
                const y = PAD_TOP + i * PITCH;
                const dim = !on ? 0.1 : active !== null && active !== i ? 0.42 : 1;
                const hidden = armed && !drawn && !reduced;
                const isFocusRing = focused?.i === i && focused.keyboard;
                return (
                  <Link
                    key={p.slug}
                    href={`/projects/${p.slug}`}
                    prefetch={false}
                    ref={(el) => {
                      linkRefs.current[i] = el as unknown as SVGAElement | null;
                    }}
                    aria-label={describe(p)}
                    aria-hidden={on ? undefined : true}
                    tabIndex={on && i === stop ? 0 : -1}
                    style={{ outline: "none", pointerEvents: on ? "auto" : "none" }}
                    onPointerEnter={() => on && setHover(i)}
                    onPointerLeave={() => setHover((h) => (h === i ? null : h))}
                    onFocus={(e) => {
                      setRover(i);
                      const keyboard = e.currentTarget.matches(":focus-visible");
                      setFocused({ i, keyboard });
                      if (keyboard) setAnnounce(`${i + 1} of ${projects.length}: ${describe(p)}`);
                    }}
                    onBlur={() => setFocused((f) => (f?.i === i ? null : f))}
                  >
                    {/* Hit area: the full lane pitch across the whole chart width */}
                    <rect x={0} y={y - LANE_GAP / 2} width={width} height={PITCH} fill="transparent" />
                    <rect
                      x={barX(p)}
                      y={y}
                      width={barW(p)}
                      height={LANE_H}
                      rx={1.5}
                      fill={sponsorColor(keyOf(p))}
                      opacity={dim}
                      style={{
                        transformBox: "fill-box",
                        transformOrigin: "0 50%",
                        transform: hidden ? "scaleX(0)" : "scaleX(1)",
                        transition: hidden
                          ? "none"
                          : `transform 600ms var(--ease-road) ${Math.min(i * 6, 520)}ms, opacity 300ms var(--ease-road)`,
                      }}
                    />
                    {isFocusRing ? (
                      <rect
                        x={barX(p) - 3}
                        y={y - 3}
                        width={barW(p) + 6}
                        height={LANE_H + 6}
                        rx={3}
                        fill="none"
                        stroke="var(--ink)"
                        strokeWidth={2}
                      />
                    ) : null}
                  </Link>
                );
              })}
            </g>
          </svg>
        ) : null}

        {tip && activeProject ? (
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute z-10 rounded border border-line-strong bg-raised p-3 shadow-menu",
              !tipBelow && "-translate-y-full",
            )}
            style={{ left: tip.left, top: tip.top, width: TIP_W }}
          >
            <div className="flex items-start gap-3">
              <RouteShield
                number={activeProject.number}
                initials={initials(activeProject.sponsor)}
                size="sm"
              />
              <div className="min-w-0">
                <p className="text-small font-semibold leading-snug text-ink">{activeProject.title}</p>
                <div className="mt-1.5 flex flex-col gap-0.5">
                  <SponsorTag name={activeProject.sponsor} colorKey={keyOf(activeProject)} />
                  <span className="meta">{dateRange(activeProject)}</span>
                  <StatusTag status={activeProject.status} />
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <figcaption className="sr-only">
        {projects.length} projects, {range.first} to {range.last}.
      </figcaption>
      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>

      <div className="sr-only">
        <table>
          <caption>Funded projects by start date</caption>
          <thead>
            <tr>
              <th scope="col">Project</th>
              <th scope="col">Title</th>
              <th scope="col">Sponsor</th>
              <th scope="col">Start</th>
              <th scope="col">End</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((p) => (
              <tr key={p.slug}>
                <td>{p.number ?? "No number"}</td>
                <th scope="row">{p.title}</th>
                <td>{p.sponsor}</td>
                <td>{p.startLabel}</td>
                <td>{p.endLabel}</td>
                <td>{p.status === "ongoing" ? "Ongoing" : "Completed"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Phone list                                                                                */
/* ----------------------------------------------------------------------------------------- */

function YearList({
  projects,
  isOn,
  filtered,
}: {
  projects: TimelineProject[];
  isOn: (p: TimelineProject) => boolean;
  filtered: boolean;
}) {
  const groups = useMemo(() => {
    const map = new Map<number, TimelineProject[]>();
    for (const p of [...projects].sort((a, b) => b.start - a.start || b.end - a.end)) {
      if (!isOn(p)) continue;
      const y = Math.floor(p.start);
      const list = map.get(y);
      if (list) list.push(p);
      else map.set(y, [p]);
    }
    return [...map.entries()].sort((a, b) => b[0] - a[0]);
  }, [projects, isOn]);

  if (groups.length === 0) {
    return <p className="py-6 text-small text-ink-2">No projects match this sponsor.</p>;
  }

  return (
    <div>
      {groups.map(([year, list], gi) => (
        <details
          key={`${year}-${filtered}`}
          open={gi < 2 || filtered}
          className="group border-t border-line last:border-b"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2 [&::-webkit-details-marker]:hidden">
            <h3 className="font-mono text-h3 tabular text-ink">{year}</h3>
            <span className="meta">
              {list.length} {list.length === 1 ? "project" : "projects"} started
            </span>
          </summary>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 pb-3">
            {list.map((p) => (
              <li key={p.slug}>
                <Link
                  href={`/projects/${p.slug}`}
                  className="flex min-h-11 items-start gap-3 rounded py-2 hover:bg-surface"
                >
                  <RouteShield number={p.number} initials={initials(p.sponsor)} size="sm" />
                  <span className="min-w-0">
                    <span className="block text-small font-semibold leading-snug text-ink">{p.title}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      <SponsorTag name={p.sponsor} colorKey={p.sponsorKey} className="text-meta" />
                      <span className="meta">{dateRange(p)}</span>
                      <StatusTag status={p.status} className="text-meta" />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
