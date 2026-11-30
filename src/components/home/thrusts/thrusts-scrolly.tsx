"use client";

import {
  motion,
  motionValue,
  useMotionValue,
  useReducedMotion,
  useScroll,
  type MotionValue,
} from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { THRUST_PROPS } from "./thrusts-props";

export type ScrollyItem = {
  key: string;
  /** Number and h3, rendered on the server. */
  head: ReactNode;
  /** Summary, highlight, focus list and links, rendered on the server. */
  body: ReactNode;
  /** Caption of the thrust's drawing. */
  figure: string;
};

/*
 * Without JS the desktop layout falls back to the same static arrangement as reduced motion: each drawing
 * sits next to its own thrust and the pinned stage is hidden. (The drawings render finished on the server.)
 */
const NOSCRIPT_CSS = `@media (min-width:64rem){
[data-ts=stage]{display:none!important}
[data-ts=grid]{display:block!important}
[data-ts=steps]{row-gap:6rem!important}
[data-ts=step]{min-height:0!important;padding-bottom:0!important}
[data-ts=article]{display:grid!important;grid-template-columns:repeat(12,minmax(0,1fr));column-gap:4rem;grid-template-rows:auto 1fr}
[data-ts=head],[data-ts=body]{grid-column:span 5/span 5}
[data-ts=fig]{display:block!important;grid-column:6/span 7;grid-row:1/span 2;margin-top:0!important}
}`;

/** Where in the viewport a step "arrives": its top crossing 60% of the viewport height. */
const STEP_OFFSET = ["start 0.6", "end 0.6"] as const;

/**
 * Scrollytelling for the four thrusts. From lg up, the thrusts scroll in a left column while a plan sheet
 * on the right stays pinned (CSS sticky, no scroll hijacking). The sheet shows the active thrust's drawing,
 * and the drawing is scrubbed by how far that thrust has scrolled past the arrival line. Below lg, under
 * reduced motion and without JS, every thrust carries its own drawing inline instead, and there is no
 * sticky element. Progress comes from motion's useScroll; there are no scroll listeners.
 */
export function ThrustsScrolly({ items }: { items: ScrollyItem[] }) {
  // One progress value per step. They start at 1 so the server HTML shows finished drawings.
  const progress = useMemo(() => items.map(() => motionValue(1)), [items]);
  const [active, setActive] = useState(-1);
  const reduce = useReducedMotion();

  const recompute = useCallback(() => {
    let a = -1;
    progress.forEach((m, i) => {
      if (m.get() > 0) a = i;
    });
    setActive(a);
  }, [progress]);

  const shown = Math.max(0, active);

  return (
    <>
      <noscript dangerouslySetInnerHTML={{ __html: `<style>${NOSCRIPT_CSS}</style>` }} />
      <div
        data-ts="grid"
        className="mt-14 md:mt-20 lg:grid lg:grid-cols-12 lg:gap-x-12 lg:motion-reduce:block xl:gap-x-16"
      >
        <ol data-ts="steps" className="flex flex-col gap-20 lg:col-span-5 lg:gap-0 lg:motion-reduce:gap-24">
          {items.map((it, i) => (
            <Step
              key={it.key}
              index={i}
              item={it}
              progress={progress[i]}
              active={!reduce && active === i}
              track={!reduce}
              onProgress={recompute}
            />
          ))}
        </ol>

        <div data-ts="stage" aria-hidden="true" className="hidden lg:col-span-7 lg:block lg:motion-reduce:hidden">
          <div className="sticky top-[97px] h-[calc(100svh-129px)] max-h-[880px] min-h-[480px]">
            <div className="flex h-full flex-col rounded border border-line bg-surface">
              <div className="relative min-h-0 flex-1">
                {THRUST_PROPS.map((Prop, i) => (
                  <div
                    key={i}
                    className={cn(
                      "absolute inset-0 flex items-center justify-center p-6 transition-opacity duration-300 ease-road xl:p-10",
                      i === shown ? "opacity-100" : "opacity-0",
                    )}
                  >
                    <div className="h-full w-full max-w-[760px]">
                      <Prop progress={progress[i]} className="h-full" />
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-6 border-t border-line px-6 py-4">
                <p className="meta tabular whitespace-nowrap">
                  Sheet {String(shown + 1).padStart(2, "0")} of {String(items.length).padStart(2, "0")}
                </p>
                <p className="min-w-0 flex-1 text-small text-ink-2">{items[shown]?.figure}</p>
                <div className="flex shrink-0 gap-1.5">
                  {progress.map((m, i) => (
                    <StepBar key={i} value={m} current={i === shown} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/** One segment of the sheet's progress rail: fills as its step plays. */
function StepBar({ value, current }: { value: MotionValue<number>; current: boolean }) {
  return (
    <span className={cn("block h-1 w-8 overflow-hidden rounded-xs", current ? "bg-line-strong" : "bg-line")}>
      <motion.span className="block h-full origin-left bg-paint" style={{ scaleX: value }} />
    </span>
  );
}

function Step({
  index,
  item,
  progress,
  active,
  track,
  onProgress,
}: {
  index: number;
  item: ScrollyItem;
  progress: MotionValue<number>;
  active: boolean;
  track: boolean;
  onProgress: () => void;
}) {
  const ref = useRef<HTMLLIElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: [...STEP_OFFSET] });

  useEffect(() => {
    if (!track) {
      progress.set(1);
      onProgress();
      return;
    }
    const sync = (v: number) => {
      progress.set(v);
      onProgress();
    };
    sync(scrollYProgress.get());
    return scrollYProgress.on("change", sync);
  }, [track, progress, scrollYProgress, onProgress]);

  return (
    <li
      ref={ref}
      data-ts="step"
      className="min-w-0 lg:min-h-[100svh] lg:pb-24 lg:last:min-h-[calc(100svh-160px)] lg:motion-reduce:min-h-0 lg:motion-reduce:pb-0"
    >
      <article
        aria-labelledby={`thrust-${item.key}`}
        data-ts="article"
        className={cn(
          "border-t-2 pt-6 transition-colors duration-300 ease-road",
          active ? "border-paint-ink" : "border-line-strong",
          "lg:motion-reduce:grid lg:motion-reduce:grid-cols-12 lg:motion-reduce:grid-rows-[auto_1fr] lg:motion-reduce:gap-x-16",
        )}
      >
        <div data-ts="head" className="lg:motion-reduce:col-span-5">
          {item.head}
        </div>
        <InlineFigure index={index} caption={item.figure} />
        <div data-ts="body" className="lg:motion-reduce:col-span-5">
          {item.body}
        </div>
      </article>
    </li>
  );
}

/**
 * The drawing inside a thrust, for phones, reduced motion and no JS. On phones it draws itself as it
 * scrolls into view; under reduced motion it is the finished drawing.
 */
function InlineFigure({ index, caption }: { index: number; caption: string }) {
  const ref = useRef<HTMLElement>(null);
  const progress = useMotionValue(1);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.95", "end 0.55"] });
  const Prop = THRUST_PROPS[index];

  useEffect(() => {
    if (reduce) {
      progress.set(1);
      return;
    }
    progress.set(scrollYProgress.get());
    return scrollYProgress.on("change", (v) => progress.set(v));
  }, [reduce, progress, scrollYProgress]);

  return (
    <figure
      ref={ref}
      data-ts="fig"
      className="mt-8 lg:hidden lg:motion-reduce:col-span-7 lg:motion-reduce:col-start-6 lg:motion-reduce:row-span-2 lg:motion-reduce:row-start-1 lg:motion-reduce:mt-0 lg:motion-reduce:block"
    >
      <div className="rounded border border-line bg-surface p-4 sm:p-8">
        <Prop progress={progress} />
      </div>
      <figcaption className="mt-3 text-small text-ink-2">{caption}</figcaption>
    </figure>
  );
}
