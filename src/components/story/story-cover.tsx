"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";
import type { StoryTaxonomy } from "@/lib/data/stories";

const W = 2400;
const H = 760;
/** Where the trunk splits, where the lanes level out, and where the exit signs stand (viewBox units). */
const SPLIT_X = W * 0.2;
const END_X = W * 0.5;
const SIGN_X = END_X + 24;
const SIGN_W = 96;
const SIGN_H = 72;
const TRUNK_Y = H * 0.5;

const pct = (v: number, of: number) => `${(v / of) * 100}%`;

/**
 * The paper's taxonomy as an interchange: one road splits into an exit lane per group, each lane ending at a
 * numbered guide sign with the group's name beside it. The exits are tabs: picking one paints its lane and
 * shows the group below. From lg up the names sit on the drawing; below lg they are listed under it.
 * Arrow keys, Home and End move between exits. Theme tokens only.
 */
export function StoryInterchange({ taxonomy, headingId }: { taxonomy: StoryTaxonomy; headingId: string }) {
  const groups = taxonomy.groups.slice(0, 8);
  const [active, setActive] = useState(0);
  const base = useId();
  const n = groups.length;
  const top = H * 0.12;
  const bottom = H * 0.88;
  const ys = Array.from({ length: n }, (_, i) => (n === 1 ? TRUNK_Y : top + ((bottom - top) * i) / (n - 1)));
  const lane = (y: number) =>
    `M ${SPLIT_X - 2} ${TRUNK_Y} C ${SPLIT_X + (END_X - SPLIT_X) * 0.45} ${TRUNK_Y}, ${SPLIT_X + (END_X - SPLIT_X) * 0.55} ${y}, ${END_X} ${y} L ${SIGN_X} ${y}`;
  const g = groups[active];

  const tabId = (i: number, set: "wide" | "narrow") => `${base}-${set}-${i}`;

  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number, set: "wide" | "narrow") {
    let next = i;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") next = (i + 1) % n;
    else if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = (i - 1 + n) % n;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    else return;
    e.preventDefault();
    setActive(next);
    document.getElementById(tabId(next, set))?.focus();
  }

  const tab = (i: number, set: "wide" | "narrow") => ({
    id: tabId(i, set),
    type: "button" as const,
    role: "tab",
    "aria-selected": i === active,
    "aria-controls": `${base}-panel`,
    tabIndex: i === active ? 0 : -1,
    onClick: () => setActive(i),
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => onKey(e, i, set),
  });

  if (!n) return null;

  return (
    <div className="mt-10">
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" aria-hidden="true">
          {/* Road surface. */}
          <g className="text-raised" fill="none" stroke="currentColor" strokeWidth={52}>
            <path d={`M -40 ${TRUNK_Y} L ${SPLIT_X} ${TRUNK_Y}`} />
            {ys.map((y) => (
              <path key={y} d={lane(y)} />
            ))}
          </g>
          {/* Lane paint: the trunk and the chosen exit in yellow, the others quiet. */}
          <g fill="none" strokeWidth={5} strokeDasharray="30 26">
            <path d={`M -40 ${TRUNK_Y} L ${SPLIT_X} ${TRUNK_Y}`} className="stroke-paint" />
            {ys.map((y, i) => (
              <path
                key={y}
                d={lane(y)}
                className={cn("transition-[stroke] duration-300 ease-road", i === active ? "stroke-paint" : "stroke-line-strong")}
              />
            ))}
          </g>
          {/* Exit number signs. */}
          {ys.map((y, i) => {
            const sy = y - SIGN_H / 2;
            return (
              <g key={y} className={cn("transition-opacity duration-300 ease-road", i === active ? "opacity-100" : "opacity-60")}>
                <rect x={SIGN_X} y={sy} width={SIGN_W} height={SIGN_H} rx={12} className="fill-sign" />
                <rect
                  x={SIGN_X + 6}
                  y={sy + 6}
                  width={SIGN_W - 12}
                  height={SIGN_H - 12}
                  rx={7}
                  fill="none"
                  strokeWidth={3}
                  className="stroke-sign-ink"
                />
                <text
                  x={SIGN_X + SIGN_W / 2}
                  y={y + 16}
                  textAnchor="middle"
                  className="fill-sign-ink"
                  style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 46 }}
                >
                  {i + 1}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Exit names beside the signs, from lg up. */}
        <div
          role="tablist"
          aria-labelledby={headingId}
          aria-orientation="vertical"
          className="absolute inset-y-0 right-0 hidden lg:block"
          style={{ left: pct(SIGN_X + SIGN_W + 28, W) }}
        >
          {groups.map((x, i) => (
            <button
              key={x.name}
              {...tab(i, "wide")}
              title={x.name}
              className={cn(
                "absolute right-0 left-0 -translate-y-1/2 py-1 text-left font-display text-[22px] font-semibold leading-[1.1] transition-colors duration-150 ease-road xl:text-[26px]",
                i === active ? "text-ink" : "text-ink-3 hover:text-ink",
              )}
              style={{ top: pct(ys[i], H) }}
            >
              <span className="sr-only">{`Exit ${i + 1}: `}</span>
              <span className="clamp-fit-2">{x.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Below lg the exits are listed under the drawing. */}
      <div role="tablist" aria-labelledby={headingId} className="mt-4 grid gap-x-6 sm:grid-cols-2 lg:hidden">
        {groups.map((x, i) => (
          <button
            key={x.name}
            {...tab(i, "narrow")}
            className={cn(
              "flex min-h-11 items-center gap-3 border-b border-line text-left text-small font-medium transition-colors duration-150 ease-road",
              i === active ? "text-ink" : "text-ink-2 hover:text-ink",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "inline-flex size-7 shrink-0 items-center justify-center rounded-[6px] bg-sign font-display text-body font-bold text-sign-ink",
                i !== active && "opacity-60",
              )}
            >
              {i + 1}
            </span>
            <span className="min-w-0">{x.name}</span>
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`${base}-panel`}
        aria-labelledby={tabId(active, "wide")}
        className="mt-8 grid gap-x-12 gap-y-5 border-t border-line pt-8 lg:grid-cols-12"
      >
        <div className="lg:col-span-5">
          <p className="meta">
            Exit {active + 1} of {n}
          </p>
          <h3 className="type-h3 mt-2 text-ink">{g.name}</h3>
        </div>
        <div className="lg:col-span-7">
          <p className="text-body text-ink-2">{g.summary}</p>
          {g.items.length ? (
            <ul className="mt-5 flex list-none flex-wrap gap-2 p-0">
              {g.items.map((it) => (
                <li key={it} className="inline-flex min-h-8 items-center rounded border border-line-strong px-3 text-small text-ink">
                  {it}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </div>
  );
}
