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
 * Major milestones on a vertical dashed rail, oldest at the top. Each stop has a square marker, the years in
 * display type, then the role or milestone and the place. The current position has a filled yellow marker.
 */
export function CareerTimeline() {
  return (
    <ol className="relative">
      <span aria-hidden="true" className="absolute bottom-3 left-[5px] top-3 w-0.5" style={rail} />
      {career.map((e) => {
        const current = e.to === null;
        return (
          <li key={`${e.from}-${e.title}`} className="relative pb-10 pl-10 last:pb-0">
            <span
              aria-hidden="true"
              className={cn(
                "absolute left-0 top-[0.55rem] size-3 rounded-[3px] border-2",
                current ? "border-paint bg-paint" : "border-line-strong bg-bg",
              )}
            />
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className={cn("font-display text-[1.75rem] font-semibold leading-none tabular", current ? "text-paint-ink" : "text-ink")}>
                {years(e)}
              </span>
              <span className="text-small text-ink-3">{e.kind}</span>
            </p>
            <p className="mt-2 text-body font-semibold text-ink [overflow-wrap:anywhere]">{e.title}</p>
            <p className="mt-0.5 text-small text-ink-2 [overflow-wrap:anywhere]">{e.place}</p>
          </li>
        );
      })}
    </ol>
  );
}
