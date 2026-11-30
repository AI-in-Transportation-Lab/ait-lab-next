"use client";

import { Fragment, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { CaretDown, CaretLeft, CaretRight, HandPointing } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import { HERO_CHANGE_EVENT, HERO_STORAGE_KEY } from "./choice";

export type PickerHero = {
  key: string;
  name: string;
  /** The hero itself, rendered on the server. */
  node: ReactNode;
};

const noop = () => () => {};

/** The hero this visitor saved last time, if it is still one of the choices. */
function readSaved(heroes: { key: string }[]): string | null {
  try {
    const v = localStorage.getItem(HERO_STORAGE_KEY);
    return v && heroes.some((h) => h.key === v) ? v : null;
  } catch {
    return null;
  }
}

function save(key: string) {
  try {
    localStorage.setItem(HERO_STORAGE_KEY, key);
  } catch {
    // Storage blocked (private mode, settings): the choice just is not remembered.
  }
}

const stepClass =
  "inline-flex size-8 shrink-0 items-center justify-center rounded border border-line-strong text-ink " +
  "transition-colors duration-150 ease-road hover:border-ink hover:bg-surface " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paint";

/**
 * The home hero, with a slim scene switcher at the bottom of its first screen. Only the chosen hero is mounted,
 * so only its canvas loads and the page keeps one H1. A hand icon marks the scene as
 * something to play with; previous and next buttons and a dropdown switch scenes, and the choice is saved for the next visit. On phones the bar sits just
 * below the hero.
 */
export function HeroPicker({ heroes, initial }: { heroes: PickerHero[]; initial: string }) {
  // The static HTML holds `initial`. In the browser, a hero saved on an earlier visit takes over; the restore
  // script in page.tsx keeps the static one hidden until then, so it never flashes first.
  const saved = useSyncExternalStore(noop, () => readSaved(heroes), () => null);
  const picked = useSyncExternalStore(noop, () => true, () => false);
  const [chosen, setChosen] = useState<string | null>(null);
  const active = chosen ?? saved ?? initial;
  const setActive = (key: string) => {
    setChosen(key);
    save(key);
  };
  const index = Math.max(0, heroes.findIndex((h) => h.key === active));
  const hero = heroes[index];
  const prev = heroes[(index - 1 + heroes.length) % heroes.length];
  const next = heroes[(index + 1) % heroes.length];
  const step = (d: number) => setActive(heroes[(index + d + heroes.length) % heroes.length].key);

  // Tell the nav to watch the hero section: on mount (the hero streams in after the nav) and after a switch.
  useEffect(() => {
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
    <div
      data-hero-picked={picked ? "1" : "0"}
      className="relative transition-opacity duration-500 ease-road motion-reduce:transition-none"
    >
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
