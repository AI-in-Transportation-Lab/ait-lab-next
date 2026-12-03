"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar, useFilterParams, type FilterGroup, type FilterSearch } from "@/components/ui/filter-bar";
import type { StoryStatus } from "@/lib/data/stories";

export type StoryBrowserItem = {
  slug: string;
  status: StoryStatus;
  /** Lowercase title, short name, venue, authors and keywords. */
  haystack: string;
  /** The story as a grid card, rendered on the server. */
  card: ReactNode;
};

export type StoryBrowserConfig = { search: FilterSearch; groups: FilterGroup[] };

function Listing({ items }: { items: StoryBrowserItem[] }) {
  return <ul className="m-0 list-none border-t-2 border-line-strong p-0">{items.map((s) => s.card)}</ul>;
}

/** Toolbar and listing in one parent (so the bar sticks). URL state: q, status. */
export function StoryBrowser({ items, config }: { items: StoryBrowserItem[]; config: StoryBrowserConfig }) {
  const { get } = useFilterParams();
  const status = get("status");
  const terms = get("q").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = items.filter((s) => (!status || s.status === status) && terms.every((w) => s.haystack.includes(w)));
  const noun = (n: number) => (n === 1 ? "story" : "stories");
  const summary = shown.length === items.length ? `${items.length} ${noun(items.length)}` : `${shown.length} of ${items.length} ${noun(items.length)}`;

  return (
    <div>
      <FilterBar className="mb-10" summary={summary} {...config} />
      {shown.length ? (
        <Listing items={shown} />
      ) : (
        <EmptyState
          title="No stories match these filters"
          description="Clear a filter or shorten the search to see more."
          action={
            <Button variant="secondary" href="/story">
              Clear filters
            </Button>
          }
        />
      )}
    </div>
  );
}

export function StoryBrowserFallback({ items, config }: { items: StoryBrowserItem[]; config: StoryBrowserConfig }) {
  return (
    <div>
      <FilterBar className="mb-10" summary={`${items.length} stories`} {...config} />
      <Listing items={items} />
    </div>
  );
}
