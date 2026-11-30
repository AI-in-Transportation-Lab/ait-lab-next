"use client";

import { useMotionValue, useScroll } from "motion/react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/cn";

/* The canvas loads after hydration; the words and links are already in the server HTML. */
const MorphScene = dynamic(() => import("./morph-scene"), { ssr: false });

export type StageStep = {
  key: string;
  /** Caption of the stage's point form for this thrust. */
  figure: string;
  /** Number, h3, copy and links, rendered on the server. */
  content: ReactNode;
};

/* Without JS there is no stage: the thrusts stack at their natural height. */
const NOSCRIPT_CSS = `[data-thrusts-stage]{display:none!important}[data-step]{min-height:0!important}`;

/**
 * The thrusts as one scene. A stage holds a single point cloud that takes a new form for each thrust as
 * the reader scrolls (see `morph-scene.tsx`). From lg up the stage fills the screen behind the words and
 * stays pinned with CSS sticky while the four thrusts scroll past on the left. On phones the stage is a
 * short sticky band under the nav and the thrusts scroll beneath it. Scrolling stays native: the scroll
 * position is read with motion's useScroll and the step positions, and turned into one number, `morph`,
 * that runs from 0 (first thrust) to 3 (last).
 */
export function ThrustsStage({ steps }: { steps: StageStep[] }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const morph = useMotionValue(0);
  const [active, setActive] = useState(-1);
  const { scrollY } = useScroll();

  const measure = useCallback(() => {
    const el = root.current;
    if (!el) return;
    const vh = window.innerHeight;
    const wide = window.matchMedia("(min-width: 1024px)").matches;
    const sb = stage.current?.getBoundingClientRect().bottom ?? 0;
    // The reading line: mid screen when the stage is behind the words, where each thrust's centre meets it.
    // On phones a thrust is taller than the band under the stage, so its title meets the middle of that band.
    const anchor = wide ? vh * 0.5 : sb + (vh - sb) * 0.5;
    const centers = Array.from(el.querySelectorAll<HTMLElement>("[data-step]")).map((s) => {
      const r = s.getBoundingClientRect();
      return wide ? (r.top + r.bottom) / 2 : r.top + 140;
    });
    if (centers.length < 2) return;
    let m: number;
    if (anchor <= centers[0]) m = (anchor - centers[0]) / (centers[1] - centers[0]);
    else {
      let i = 0;
      while (i < centers.length - 2 && anchor > centers[i + 1]) i++;
      m = i + (anchor - centers[i]) / (centers[i + 1] - centers[i]);
    }
    m = Math.max(-0.5, Math.min(centers.length - 1 + 0.5, m));
    morph.set(m);
    const a = Math.max(0, Math.min(centers.length - 1, Math.round(m)));
    setActive((p) => (p === a ? p : a));
  }, [morph]);

  useEffect(() => {
    measure();
    const unsub = scrollY.on("change", measure);
    const ro = new ResizeObserver(measure);
    if (root.current) ro.observe(root.current);
    return () => {
      unsub();
      ro.disconnect();
    };
  }, [measure, scrollY]);

  const shown = Math.max(0, active);

  return (
    <div ref={root} data-thrusts="" className="relative mt-10 md:mt-14 lg:mt-4">
      <noscript dangerouslySetInnerHTML={{ __html: `<style>${NOSCRIPT_CSS}</style>` }} />
      <div
        ref={stage}
        data-thrusts-stage=""
        aria-hidden="true"
        className="sticky top-[65px] z-10 h-[38svh] min-h-[260px] bg-bg lg:z-0 lg:-mb-[max(calc(100svh-65px),560px)] lg:h-[max(calc(100svh-65px),560px)] lg:bg-transparent"
      >
        <MorphScene morph={morph} />
        <Container className="pointer-events-none absolute inset-x-0 bottom-0 hidden justify-end pb-3 md:flex lg:pb-8">
          <p className="meta max-w-[36ch] text-right">
            <span className="tabular text-ink-2">{String(shown + 1).padStart(2, "0")}</span>{" "}
            {steps[shown]?.figure}
          </p>
        </Container>
      </div>

      <Container>
        <ol className="relative lg:z-10">
          {steps.map((s, i) => (
            <li
              key={s.key}
              data-step=""
              className={cn(
                "flex min-h-[50svh] items-center py-10 transition-opacity duration-300 ease-road focus-within:opacity-100",
                "lg:min-h-[max(66svh,480px)] lg:py-16",
                active >= 0 && active !== i && "opacity-30",
              )}
            >
              <div data-thrusts-col="" className="w-full min-w-0 lg:w-5/12 xl:w-[38%]">
                {s.content}
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </div>
  );
}
