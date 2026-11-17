"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react/dist/ssr";

const btn =
  "inline-flex size-12 items-center justify-center rounded border-2 border-line-strong text-ink " +
  "transition-[background-color,border-color,opacity,transform] duration-150 ease-road hover:border-ink hover:bg-surface " +
  "active:translate-y-px disabled:pointer-events-none disabled:opacity-40";

/** Left padding that lines the first card up with the Container gutter at every width. */
const PAD = "pl-4 sm:pl-6 lg:pl-8 min-[1440px]:pl-[calc((100vw-1440px)/2+2rem)]";
const SCROLL_PAD = "scroll-pl-4 sm:scroll-pl-6 lg:scroll-pl-8 min-[1440px]:scroll-pl-[calc((100vw-1440px)/2+2rem)]";

/**
 * Header controls and a full-bleed scroll-snap row. A focusable scroller, previous and next buttons and a
 * progress bar that follows the scroll position. The cards are server rendered and passed in as children.
 */
export function GantryRow({
  children,
  label,
  count,
  skipTo,
}: {
  children: ReactNode;
  label: string;
  count: number;
  /** Anchor after the row. Keyboard users get a "Skip" link so they need not tab through every card. */
  skipTo?: string;
}) {
  const ref = useRef<HTMLUListElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const prevBtn = useRef<HTMLButtonElement>(null);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const [thumb, setThumb] = useState({ left: 0, width: 20 });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const ratio = el.clientWidth / el.scrollWidth;
    const pos = max > 0 ? el.scrollLeft / max : 0;
    const start = el.scrollLeft <= 4;
    const end = el.scrollLeft >= max - 4;
    setAtStart(start);
    setAtEnd(end);
    // A button that disables itself while focused would drop focus to the body. Hand it to the other one.
    if (end && document.activeElement === nextBtn.current) prevBtn.current?.focus();
    if (start && document.activeElement === prevBtn.current) nextBtn.current?.focus();
    setThumb({ width: ratio * 100, left: pos * (1 - ratio) * 100 });
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update]);

  function go(dir: 1 | -1) {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" });
  }

  return (
    <div>
      <div className="mx-auto flex w-full max-w-[1440px] items-center gap-6 px-4 sm:px-6 lg:px-8">
        <div className="relative h-1 flex-1 rounded-full bg-line-strong/40" aria-hidden="true">
          <div
            className="absolute inset-y-0 rounded-full bg-paint transition-[left,width] duration-150 ease-road"
            style={{ left: `${thumb.left}%`, width: `${thumb.width}%` }}
          />
        </div>
        <p className="meta hidden sm:block">{count} projects</p>
        <div className="flex gap-2">
          <button ref={prevBtn} type="button" className={btn} onClick={() => go(-1)} disabled={atStart} aria-label="Previous projects">
            <ArrowLeft size={20} weight="bold" aria-hidden="true" />
          </button>
          <button ref={nextBtn} type="button" className={btn} onClick={() => go(1)} disabled={atEnd} aria-label="Next projects">
            <ArrowRight size={20} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </div>
      {skipTo ? (
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <a
            href={skipTo}
            className="sr-only focus-visible:not-sr-only focus-visible:mt-4 focus-visible:inline-flex focus-visible:min-h-11 focus-visible:items-center focus-visible:rounded focus-visible:bg-paint focus-visible:px-4 focus-visible:text-small focus-visible:font-semibold focus-visible:text-on-paint"
          >
            Skip the {count} projects
          </a>
        </div>
      ) : null}
      <ul
        ref={ref}
        onScroll={update}
        tabIndex={0}
        aria-label={label}
        className={`mt-10 flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto pr-8 pt-10 pb-6 [scrollbar-width:none] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ink [&::-webkit-scrollbar]:hidden ${PAD} ${SCROLL_PAD}`}
      >
        {children}
      </ul>
    </div>
  );
}
