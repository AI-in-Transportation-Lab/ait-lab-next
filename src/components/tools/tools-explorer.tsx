"use client";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  FilterBar,
  useFilterParams,
  type FilterGroup,
  type FilterSearch,
  type FilterSort,
} from "@/components/ui/filter-bar";
import { Centerline } from "@/components/ui/centerline";
import { useLegacyParams } from "../legacy-params";
import { ToolCard, type ToolItem } from "./tool-card";

/** The previous site: search, project (name), branch (the old scale filter, no longer offered), page. */
const LEGACY = [{ from: "search", to: "q" }, { from: "branch" }, { from: "project", to: "q" }, { from: "page" }];

export type ToolsConfig = { search: FilterSearch; groups: FilterGroup[]; sort: FilterSort };

type SortKey = "newest" | "oldest" | "title";

function sortTools(tools: ToolItem[], sort: SortKey): ToolItem[] {
  const out = [...tools];
  if (sort === "title") out.sort((a, b) => a.title.localeCompare(b.title));
  else out.sort((a, b) => (sort === "oldest" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
  return out;
}

/** An even grid: one, two or three columns, every card the same height. */
function Gallery({ tools, priorityCount = 0 }: { tools: ToolItem[]; priorityCount?: number }) {
  return (
    <ul className="m-0 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
      {tools.map((t, i) => (
        <li key={t.slug} className="min-w-0">
          <ToolCard tool={t} as="div" priority={i < priorityCount} />
        </li>
      ))}
    </ul>
  );
}

/**
 * A year as a stretch of road: the year in display type, a yellow paint centerline running across the row,
 * and the count in mono at the end. The line takes whatever width is left, so the row always reads as one piece.
 */
function YearHeading({ id, year, count }: { id: string; year: number; count: number }) {
  return (
    <div className="flex items-center gap-5 sm:gap-8">
      <h2 id={id} className="type-h2 tabular shrink-0 text-ink">
        {year}
      </h2>
      <Centerline tone="paint" thick className="min-w-8 flex-1" />
      <p className="meta shrink-0 tabular">{count === 1 ? "1 tool" : `${count} tools`}</p>
    </div>
  );
}

/** Tools grouped by year, newest or oldest group first, each under its YearHeading. */
function ByYear({ tools }: { tools: ToolItem[] }) {
  const groups: { year: number; tools: ToolItem[] }[] = [];
  for (const t of tools) {
    const last = groups[groups.length - 1];
    if (last && last.year === t.year) last.tools.push(t);
    else groups.push({ year: t.year, tools: [t] });
  }
  return (
    <div className="flex flex-col gap-16 md:gap-24">
      {groups.map((g, i) => (
        <section key={g.year} aria-labelledby={`tools-${g.year}`}>
          <YearHeading id={`tools-${g.year}`} year={g.year} count={g.tools.length} />
          <div className="mt-8 md:mt-10">
            <Gallery tools={g.tools} priorityCount={i === 0 ? 3 : 0} />
          </div>
        </section>
      ))}
    </div>
  );
}

/** The list: grouped by year (newest or oldest first), or one grid when sorted by title. */
function Listing({ tools, sort }: { tools: ToolItem[]; sort: SortKey }) {
  const sorted = sortTools(tools, sort);
  if (sort === "title") {
    return (
      <>
        <h2 className="sr-only">All tools, A to Z</h2>
        <Gallery tools={sorted} priorityCount={3} />
      </>
    );
  }
  return <ByYear tools={sorted} />;
}

function sortOf(value: string): SortKey {
  return value === "oldest" || value === "title" ? value : "newest";
}

/**
 * Toolbar and listing in one parent (so the bar sticks). URL state: q, category, area, kind, code, sort.
 */
export function ToolsExplorer({ tools, config }: { tools: ToolItem[]; config: ToolsConfig }) {
  useLegacyParams(LEGACY);
  const { get, getAll } = useFilterParams();
  const areas = getAll("area");
  const kind = get("kind");
  const category = get("category");
  const code = get("code");
  const sort = sortOf(get("sort"));
  const terms = get("q").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = tools.filter(
    (t) =>
      (!areas.length || areas.some((a) => t.areas.includes(a))) &&
      (!kind || t.kind === kind) &&
      (!category || t.category === category) &&
      (!code || Boolean(t.repo)) &&
      terms.every((w) => t.haystack.includes(w)),
  );
  const summary = shown.length === tools.length ? `${tools.length} tools` : `${shown.length} of ${tools.length} tools`;

  return (
    <div>
      <FilterBar className="mb-10" summary={summary} {...config} />
      {shown.length ? (
        <Listing tools={shown} sort={sort} />
      ) : (
        <EmptyState
          title="No tools match these filters"
          description="Clear a filter or shorten the search to see more."
          action={
            <Button variant="secondary" href="/tools">
              Clear filters
            </Button>
          }
        />
      )}
    </div>
  );
}

export function ToolsExplorerFallback({ tools, config }: { tools: ToolItem[]; config: ToolsConfig }) {
  return (
    <div>
      <FilterBar className="mb-10" summary={`${tools.length} tools`} {...config} />
      <Listing tools={tools} sort="newest" />
    </div>
  );
}
