import type { CSSProperties } from "react";
import { career, type CareerEntry } from "@/components/about/career";
import { cn } from "@/lib/cn";

function years(e: CareerEntry) {
  if (e.to === null) return `${e.from} to now`;
  if (e.to === undefined || e.to === e.from) return String(e.from);
  return `${e.from} to ${e.to}`;
}

/** A vertical centerline: the dashed road paint, turned on its side. */
const rail: CSSProperties = {
  backgroundImage: "linear-gradient(180deg, var(--line-strong) 0 10px, transparent 10px 18px)",
  backgroundSize: "2px 18px",
  backgroundRepeat: "repeat-y",
};

/**
 * Major milestones on a vertical dashed rail, oldest at the top, one compact row each: a square marker, the
 * years, then the role and the place. The current position has a filled yellow marker.
 */
export function CareerTimeline() {
  return (
    <ol className="relative">
      <span aria-hidden="true" className="absolute bottom-3 left-[5px] top-3 w-0.5" style={rail} />
      {career.map((e) => {
        const current = e.to === null;
        return (
          <li key={`${e.from}-${e.title}`} className="relative grid gap-x-6 pb-5 pl-8 last:pb-0 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
            <span
              aria-hidden="true"
              className={cn(
                "absolute left-0 top-[0.4rem] size-3 rounded-[3px] border-2",
                current ? "border-paint bg-paint" : "border-line-strong bg-bg",
              )}
            />
            <p className={cn("font-display text-[1.375rem] font-semibold leading-tight tabular", current ? "text-paint-ink" : "text-ink")}>
              {years(e)}
            </p>
            <p className="min-w-0 text-body text-ink [overflow-wrap:anywhere]">
              <span className="font-semibold">{e.title}</span>
              <span className="text-ink-2">, {e.place}</span>
            </p>
          </li>
        );
      })}
    </ol>
  );
}
