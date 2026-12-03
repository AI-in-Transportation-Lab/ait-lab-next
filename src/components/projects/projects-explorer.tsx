"use client";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar, useFilterParams, type FilterGroup, type FilterSearch, type FilterSort } from "@/components/ui/filter-bar";
import { usePathname, useRouter } from "next/navigation";
import { ProjectRows } from "./project-rows";
import { roleSlug, type ProjectListItem } from "./project-meta";
import { SORTS, SORT_DEFAULT } from "./project-sorts";
import { slugValue, unlessAll, useLegacyParams } from "../legacy-params";

/** NCHRP projects are listed under the National Academies now; old links to the NCHRP filter land there. */
const SPONSOR_ALIASES: Record<string, string> = { nchrp: "national-academies" };
const sponsorValue = (v: string) =>
  v
    .split(",")
    .map((s) => SPONSOR_ALIASES[slugValue(s)] ?? slugValue(s))
    .filter(Boolean)
    .join(",");

/** The previous site: search, sponsor (name), status, role, year, page. */
const LEGACY = [
  { from: "search", to: "q" },
  { from: "status", to: "status", map: unlessAll((v) => v.trim().toLowerCase()) },
  { from: "role", to: "role", map: unlessAll((v) => (v === "pi-copi" ? "" : v)) },
  { from: "sponsor", to: "sponsor", map: unlessAll(sponsorValue) },
  { from: "year" },
  { from: "page" },
];

export type ExplorerConfig = { search: FilterSearch; groups: FilterGroup[]; sort: FilterSort };

/**
 * The toolbar and the list in one parent (so the bar can stick). State lives in the URL:
 * q, status, sponsor (comma list), role, sort. Rendered inside a Suspense boundary whose fallback holds
 * the unfiltered list, so the server HTML has all projects.
 */
export function ProjectsExplorer({ projects, config }: { projects: ProjectListItem[]; config: ExplorerConfig }) {
  useLegacyParams(LEGACY);
  const { get, getAll } = useFilterParams();
  const status = get("status");
  const role = get("role");
  const sponsors = getAll("sponsor");
  const terms = get("q").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const sortValue = SORTS[get("sort")] ? get("sort") : SORT_DEFAULT;
  const sort = SORTS[sortValue];
  const router = useRouter();
  const pathname = usePathname();

  /** Same URL param the Sort dropdown writes, so the header and the dropdown always agree. */
  function setSort(value: string) {
    const next = new URLSearchParams(window.location.search);
    if (value === SORT_DEFAULT) next.delete("sort");
    else next.set("sort", value);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const shown = projects
    .filter(
      (p) =>
        (!status || p.status === status) &&
        (!role || roleSlug(p.role) === role) &&
        (sponsors.length === 0 || sponsors.includes(p.sponsorKey)) &&
        terms.every((t) => {
          if (p.haystack.includes(t)) return true;
          const c = t.replace(/[^a-z0-9]/g, "");
          return c.length > 0 && p.compact.includes(c);
        }),
    )
    .sort(sort);

  const summary = shown.length === projects.length ? `${projects.length} projects` : `${shown.length} of ${projects.length} projects`;

  return (
    <div>
      <FilterBar className="mb-6" summary={summary} {...config} />
      {shown.length ? (
        <ProjectRows projects={shown} label="Projects" sort={sortValue} onSort={setSort} />
      ) : (
        <EmptyState
          title="No projects match these filters"
          description="Clear a filter or shorten the search to see more."
          action={
            <Button variant="secondary" href="/projects">
              Clear filters
            </Button>
          }
        />
      )}
    </div>
  );
}

/** Server fallback: the same bar (static) and the full list. */
export function ProjectsExplorerFallback({ projects, config }: { projects: ProjectListItem[]; config: ExplorerConfig }) {
  return (
    <div>
      <FilterBar className="mb-6" summary={`${projects.length} projects`} {...config} />
      <ProjectRows projects={projects} label="Projects" />
    </div>
  );
}
