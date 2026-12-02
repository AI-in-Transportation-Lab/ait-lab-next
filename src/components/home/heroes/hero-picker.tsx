"use client";

import { Fragment, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { CaretDown, CaretLeft, CaretRight, HandPointing, X } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import { HERO_CHANGE_EVENT, HERO_STORAGE_KEY, HERO_TOUR_KEY } from "./choice";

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

/** Whether this browser has already seen (or dismissed) the switcher tip. Blocked storage counts as seen. */
function readTourSeen(): boolean {
  try {
    return localStorage.getItem(HERO_TOUR_KEY) === "seen";
  } catch {
    return true;
  }
}

function markTourSeen() {
  try {
    localStorage.setItem(HERO_TOUR_KEY, "seen");
  } catch {
    // Storage blocked: the tip just shows again next time.
  }
}

/** The tip rises in once, a moment after the hero has drawn. Under reduced motion it simply appears. */
const TOUR_CSS = `
@keyframes hx-tour { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
.hx-tour { animation: hx-tour 500ms cubic-bezier(0.16,1,0.3,1) 1200ms both; }
@media (prefers-reduced-motion: reduce) { .hx-tour { animation: none; } }
`;

const stepClass =
  "inline-flex size-8 shrink-0 items-center justify-center rounded border border-line-strong text-ink " +
  "transition-colors duration-150 ease-road hover:border-ink hover:bg-surface " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paint";

/**
 * The home hero, with a slim scene switcher at the bottom of its first screen. Only the chosen hero is mounted,
 * so only its canvas loads and the page keeps one H1. A hand icon marks the scene as
 * something to play with; previous and next buttons and a dropdown switch scenes, and the choice is saved for
 * the next visit. On a first visit a tip above the bar says the view can change. On phones the bar sits just
 * below the hero.
 */
export function HeroPicker({ heroes, initial }: { heroes: PickerHero[]; initial: string }) {
  // The static HTML holds `initial`. In the browser, a hero saved on an earlier visit takes over; the restore
  // script in page.tsx keeps the static one hidden until then, so it never flashes first.
  const saved = useSyncExternalStore(noop, () => readSaved(heroes), () => null);
  const picked = useSyncExternalStore(noop, () => true, () => false);
  const [chosen, setChosen] = useState<string | null>(null);
  const active = chosen ?? saved ?? initial;

  // First visit: a tip above the switcher says the view can change. It goes for good once the visitor switches
  // or dismisses it. On the server, and before hydration, it counts as seen, so it is never in the static HTML.
  const tourSeen = useSyncExternalStore(noop, readTourSeen, () => true);
  const [tourDone, setTourDone] = useState(false);
  const showTour = !tourSeen && !tourDone;
  const endTour = () => {
    setTourDone(true);
    markTourSeen();
  };

  const setActive = (key: string) => {
    setChosen(key);
    save(key);
    if (showTour) endTour();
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

  // Escape closes the tip.
  useEffect(() => {
    if (!showTour) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setTourDone(true);
        markTourSeen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showTour]);

  const tour = (align: string, below: boolean) => (
    <div
      role="note"
      aria-label="Tip"
      data-no-ripple=""
      className={cn(
        "hx-tour absolute w-[min(19rem,calc(100vw-2rem))] rounded border-2 border-paint bg-raised p-4 text-left",
        below ? "top-full mt-3" : "bottom-full mb-3",
        align,
      )}
    >
      <style>{TOUR_CSS}</style>
      <div className="flex items-start gap-3">
        <HandPointing size={20} weight="bold" aria-hidden="true" className="mt-0.5 shrink-0 text-paint-ink" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">Change the view</p>
          <p className="mt-1 text-small text-ink-2">
            This scene is live. Use the arrows or the menu to switch between {heroes.length} views of the road.
          </p>
          <div className="mt-3 flex items-center gap-4">
            <button
              type="button"
              onClick={() => step(1)}
              className="inline-flex h-9 items-center rounded border-2 border-paint bg-paint px-3.5 text-small font-bold text-on-paint transition-colors duration-150 ease-road hover:border-paint-hover hover:bg-paint-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paint"
            >
              Show me
            </button>
            <button
              type="button"
              onClick={endTour}
              className="h-9 rounded text-small font-semibold text-ink-2 transition-colors duration-150 ease-road hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paint"
            >
              Got it
            </button>
          </div>
        </div>
        <button type="button" onClick={endTour} className="-mt-1 -mr-1 inline-flex size-8 shrink-0 items-center justify-center rounded text-ink-3 transition-colors duration-150 ease-road hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paint" aria-label="Close tip">
          <X size={16} weight="bold" aria-hidden="true" />
        </button>
      </div>
      {/* The tail points at the switcher: down from above it, or up from below it on phones. */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute size-3 rotate-45 border-paint bg-raised",
          below ? "-top-[7px] left-1/2 -translate-x-1/2 border-t-2 border-l-2" : "-bottom-[7px] right-14 border-r-2 border-b-2",
        )}
      />
    </div>
  );

  const bar = (where: string, tourAlign: string, tourBelow = false) => (
    <div
      role="group"
      aria-label="Hero scene"
      className={cn(
        "pointer-events-auto flex items-center gap-3 rounded border bg-bg p-1 pl-3 transition-colors duration-300 ease-road",
        showTour ? "border-paint" : "border-line",
        where,
      )}
    >
      {showTour ? tour(tourAlign, tourBelow) : null}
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
        {bar("absolute right-6 bottom-4 lg:right-8", "right-0")}
      </div>
      {/* Phones: the hero's words fill its first screen, so the bar sits just below the hero instead, with the
          tip under it so it never covers the hero's buttons. */}
      <div className="relative z-20 flex justify-center px-4 pt-3 sm:hidden">{bar("relative", "left-1/2 -translate-x-1/2", true)}</div>
    </div>
  );
}
