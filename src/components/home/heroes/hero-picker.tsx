"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { HandPointing } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import { HERO_CHANGE_EVENT } from "./choice";

export type PickerHero = {
  key: string;
  name: string;
  /** How to play with it with a mouse. */
  hint: string;
  /** The same on a touch screen. */
  tapHint: string;
  /** The hero itself, rendered on the server. */
  node: ReactNode;
};

/**
 * The home hero with a slim scene switcher at the bottom of its first screen. Only the chosen hero is mounted,
 * so only its canvas loads and the page keeps one H1. A hand icon and one short line say the scene is live;
 * the names switch scenes. On phones only the icon and the names show, just below the hero.
 */
export function HeroPicker({ heroes, initial }: { heroes: PickerHero[]; initial: string }) {
  const [active, setActive] = useState(initial);
  const first = useRef(true);
  const hero = heroes.find((h) => h.key === active) ?? heroes[0];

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
      className={cn("pointer-events-auto flex items-center gap-3 rounded border border-line bg-bg py-1 pr-1 pl-3", where)}
    >
      <HandPointing size={16} weight="bold" aria-hidden="true" className="shrink-0 text-paint-ink" />
      <p className="hidden max-w-[19rem] truncate text-small text-ink-2 lg:block" aria-live="polite">
        <span className="pointer-coarse:hidden">{hero.hint}</span>
        <span className="hidden pointer-coarse:inline">{hero.tapHint}</span>
      </p>
      <span aria-hidden="true" className="hidden h-5 w-px bg-line lg:block" />
      <div className="flex items-center">
        {heroes.map((h) => {
          const on = h.key === hero.key;
          return (
            <button
              key={h.key}
              type="button"
              aria-pressed={on}
              title={on ? undefined : h.hint}
              onClick={() => setActive(h.key)}
              className={cn(
                "h-8 rounded px-2 text-small transition-colors duration-150 ease-road sm:px-2.5",
                on
                  ? "font-semibold text-ink underline decoration-paint decoration-2 underline-offset-[6px]"
                  : "text-ink-3 hover:text-ink",
              )}
            >
              {h.name}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="relative">
      <Fragment key={hero.key}>{hero.node}</Fragment>
      {/* From sm up: at the bottom edge of the hero's first screen, below the 65px nav. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 hidden h-[min(calc(100svh-65px),calc(60rem-65px))] sm:block">
        {bar("absolute right-6 bottom-5 lg:right-8")}
      </div>
      {/* Phones: the hero's words fill its first screen, so the bar sits just below the hero instead. */}
      <div className="relative z-20 flex justify-center px-4 pt-3 sm:hidden">{bar("")}</div>
    </div>
  );
}
