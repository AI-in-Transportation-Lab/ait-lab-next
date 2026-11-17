"use client";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar, useFilterParams, type FilterGroup, type FilterSearch } from "@/components/ui/filter-bar";
import { slugValue, unlessAll, useLegacyParams } from "../legacy-params";
import { ToolCard, type ToolItem } from "./tool-card";

/** The previous site: search, project (name), branch (the scale), page. */
const LEGACY = [
  { from: "search", to: "q" },
  { from: "branch", to: "scale", map: unlessAll((v) => (slugValue(v) === "other" ? "" : slugValue(v))) },
  { from: "project", to: "q" },
  { from: "page" },
];

export type ToolsConfig = { search: FilterSearch; groups: FilterGroup[] };

/** An even grid: one, two or three columns, every card the same height. */
function Gallery({ tools }: { tools: ToolItem[] }) {
  return (
    <ul className="m-0 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
      {tools.map((t, i) => (
        <li key={t.slug} className="min-w-0">
          <ToolCard tool={t} as="div" priority={i < 3} />
        </li>
      ))}
    </ul>
  );
}

/**
 * Toolbar and gallery in one parent (so the bar sticks). URL state: q, kind, scale.
 */
export function ToolsExplorer({ tools, config }: { tools: ToolItem[]; config: ToolsConfig }) {
  useLegacyParams(LEGACY);
  const { get } = useFilterParams();
  const kind = get("kind");
  const scale = get("scale");
  const terms = get("q").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = tools.filter(
    (t) =>
      (!kind || t.kind === kind) && (!scale || t.scale === scale) && terms.every((w) => t.haystack.includes(w)),
  );
  const summary = shown.length === tools.length ? `${tools.length} tools` : `${shown.length} of ${tools.length} tools`;

  return (
    <div>
      <FilterBar className="mb-6" summary={summary} {...config} />
      {shown.length ? (
        <Gallery tools={shown} />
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
      <FilterBar className="mb-6" summary={`${tools.length} tools`} {...config} />
      <Gallery tools={tools} />
    </div>
  );
}
