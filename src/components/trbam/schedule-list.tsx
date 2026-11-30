"use client";

import { useMemo } from "react";
import { FilterBar, useFilterParams } from "@/components/ui/filter-bar";
import type { TrbamDay } from "@/lib/data/trbam";
import { ScheduleView, scheduleFilters } from "./schedule-view";

/** Day chips and one search over author names, titles and paper numbers, kept in ?day= and ?q=. */
export function ScheduleList({ days, clearHref }: { days: TrbamDay[]; clearHref: string }) {
  const { get } = useFilterParams();
  const day = get("day");
  const q = get("q").trim().toLowerCase();

  const filtered = useMemo(
    () =>
      days
        .filter((d) => !day || d.date === day)
        .map((d) => ({
          ...d,
          papers: q
            ? d.papers.filter(
                (p) =>
                  p.title.toLowerCase().includes(q) ||
                  p.id.toLowerCase().includes(q) ||
                  p.authors.some((a) => a.name.toLowerCase().includes(q)),
              )
            : d.papers,
        })),
    [days, day, q],
  );
  const total = days.reduce((n, d) => n + d.papers.length, 0);
  const shown = filtered.reduce((n, d) => n + d.papers.length, 0);

  return (
    <>
      <FilterBar
        className="mb-6"
        {...scheduleFilters(days)}
        summary={shown === total ? `${total} papers` : `${shown} of ${total} papers`}
      />
      <ScheduleView days={filtered} clearHref={clearHref} />
    </>
  );
}
