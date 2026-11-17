"use client";

import { useMemo } from "react";
import { FilterBar, useFilterParams } from "@/components/ui/filter-bar";
import { categoryOf, newsFilters } from "./news-filters";
import { unlessAll, useLegacyParams } from "../legacy-params";
import { TimelineView, type TimelineEntry } from "./timeline-view";

/** The previous site: search, category (the title prefix), year, tab, page, perPage. */
const LEGACY = [
  { from: "search", to: "q" },
  {
    from: "category",
    to: "category",
    map: unlessAll((v) => {
      const s = v.trim().toLowerCase();
      if (s === "funding" || s === "publication" || s === "other") return s;
      return s.includes("funding") ? "funding" : s.includes("paper") || s.includes("publi") ? "publication" : "other";
    }),
  },
  { from: "year" },
  { from: "tab" },
  { from: "page" },
  { from: "perPage" },
];

/** Category (with All) and a search over type and description, kept in ?category= and ?q= so a view can be shared. */
export function NewsTimeline({ items }: { items: TimelineEntry[] }) {
  useLegacyParams(LEGACY);
  const { get } = useFilterParams();
  const category = get("category");
  const q = get("q").trim().toLowerCase();

  const shown = useMemo(
    () =>
      items.filter(
        (i) =>
          (!category || categoryOf(i) === category) &&
          (!q || i.title.toLowerCase().includes(q) || i.description.toLowerCase().includes(q)),
      ),
    [items, category, q],
  );

  return (
    <>
      <FilterBar className="mb-10" {...newsFilters(items)} summary={shown.length === items.length ? `${items.length} news items` : `${shown.length} of ${items.length} news items`} />
      <TimelineView items={shown} />
    </>
  );
}
