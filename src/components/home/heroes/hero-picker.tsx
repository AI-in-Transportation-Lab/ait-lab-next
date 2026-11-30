"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { CaretDown, CaretLeft, CaretRight, HandPointing } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import { HERO_CHANGE_EVENT } from "./choice";

export type PickerHero = {
  key: string;
  name: string;
  /** The hero itself, rendered on the server. */
  node: ReactNode;
};

const stepClass =
  "inline-flex size-8 shrink-0 items-center justify-center rounded border border-line-strong text-ink " +
  "transition-colors duration-150 ease-road hover:border-ink hover:bg-surface " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paint";

/**
 * The home hero with a slim scene switcher at the bottom of its first screen. Only the chosen hero is mounted,
 * so only its canvas loads and the page keeps one H1. A hand icon marks the scene as
 * something to play with; previous and next buttons and a dropdown switch scenes. On phones the bar sits just
 * below the hero.
 */
export function HeroPicker({ heroes, initial }: { heroes: PickerHero[]; initial: string }) {
  const [active, setActive] = useState(initial);
  const first = useRef(true);
  const index = Math.max(0, heroes.findIndex((h) => h.key === active));
  const hero = heroes[index];
  const prev = heroes[(index - 1 + heroes.length) % heroes.length];
  const next = heroes[(index + 1) % heroes.length];
  const step = (d: number) => setActive(heroes[(index + d + heroes.length) % heroes.length].key);

  // After a switch, tell the nav to watch the new hero section.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.dispatchEvent(new Event(HERO_CHANGE_EVENT));
  }, [active]);

  const bar = (where: string) => (
    <div
      role="group"
      aria-label="Hero scene"
      className={cn("pointer-events-auto flex items-center gap-3 rounded border border-line bg-bg p-1 pl-3", where)}
    >
      <HandPointing size={16} weight="bold" aria-hidden="true" className="shrink-0 text-paint-ink" />
      <div className="flex items-center gap-1.5">
        <button type="button" onClick={() => step(-1)} className={stepClass} aria-label={`Previous scene: ${prev.name}`}>
          <CaretLeft size={16} weight="bold" aria-hidden="true" />
        </button>
        <label className="relative">
          <span className="sr-only">Hero scene</span>
          <select
            value={hero.key}
            onChange={(e) => setActive(e.target.value)}
            className="h-8 w-36 cursor-pointer appearance-none truncate rounded border border-line-strong bg-bg pr-8 pl-2.5 text-small font-semibold text-ink transition-colors duration-150 ease-road hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paint"
          >
            {heroes.map((h) => (
              <option key={h.key} value={h.key}>
                {h.name}
              </option>
            ))}
          </select>
          <CaretDown
            size={14}
            weight="bold"
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-2"
          />
        </label>
        <button type="button" onClick={() => step(1)} className={stepClass} aria-label={`Next scene: ${next.name}`}>
          <CaretRight size={16} weight="bold" aria-hidden="true" />
        </button>
        <span className="hidden pr-1.5 pl-0.5 font-mono text-meta text-ink-3 tabular lg:inline">
          {index + 1} of {heroes.length}
        </span>
      </div>
    </div>
  );

  return (
    <div className="relative">
      <Fragment key={hero.key}>{hero.node}</Fragment>
      {/* From sm up: at the bottom edge of the hero's first screen. The hero's -65px top margin collapses
          through this wrapper, so its top is the top of the viewport. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 hidden h-[min(100svh,60rem)] sm:block">
        {bar("absolute right-6 bottom-4 lg:right-8")}
      </div>
      {/* Phones: the hero's words fill its first screen, so the bar sits just below the hero instead. */}
      <div className="relative z-20 flex justify-center px-4 pt-3 sm:hidden">{bar("")}</div>
    </div>
  );
}
