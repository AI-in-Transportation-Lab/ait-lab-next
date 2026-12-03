"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { FilterBar, useFilterParams } from "@/components/ui/filter-bar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { TextLink } from "@/components/ui/text-link";
import { ListBullets, SquaresFour } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";
import { AREA_SHORT } from "@/lib/research-area-labels";
import { PublicationList } from "./publication-item";
import { PaperGrid } from "./paper-card";
import {
  SORT_OPTIONS,
  TYPE_LABEL,
  TYPE_ORDER,
  applyQuery,
  type EraOption,
  type PublicationRow,
} from "./filters";

const PAGE = 24;

/**
 * Search, era, type, research area, free to read and sort, all in the URL, shown as cards (default) or as a
 * sortable list (`view=list`). Reads the old site's params too (search, era,
 * category, sort, year, journal). The full list is rendered on the server as the Suspense
 * fallback in the page, so search engines see every paper; this component shows a page of
 * results at a time to keep the DOM small.
 */
export function PublicationsBrowser({
  rows,
  eras,
}: {
  rows: PublicationRow[];
  eras: EraOption[];
}) {
  const { get, params } = useFilterParams();
  const router = useRouter();
  const pathname = usePathname();
  const query = {
    search: get("search"),
    era: get("era"),
    category: get("category"),
    sort: get("sort"),
    area: get("area"),
    free: get("free"),
    year: get("year"),
    journal: get("journal"),
  };
  const view = get("view") === "list" ? "list" : "cards";
  const filtered = useMemo(
    () => applyQuery(rows, query),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      rows,
      query.search,
      query.era,
      query.category,
      query.sort,
      query.area,
      query.free,
      query.year,
      query.journal,
    ],
  );

  // The visible count resets whenever the filters change, without an effect.
  const signature = params.toString();
  const [shown, setShown] = useState({ signature, count: PAGE });
  const count = shown.signature === signature ? shown.count : PAGE;
  const visible = filtered.slice(0, count);

  // After "Show more", move focus to the first new paper so keyboard and screen reader users continue from there
  // (the button itself disappears after the last page, which would drop focus to the body).
  const listRef = useRef<HTMLDivElement>(null);
  const focusFrom = useRef<number | null>(null);
  useEffect(() => {
    if (focusFrom.current === null) return;
    const idx = focusFrom.current;
    focusFrom.current = null;
    listRef.current
      ?.querySelectorAll<HTMLElement>("ol > li")
      [idx]?.querySelector<HTMLElement>("a")
      ?.focus();
  }, [visible.length]);

  function setParam(key: string, value: string, fallback: string) {
    const next = new URLSearchParams(window.location.search);
    if (value === fallback) next.delete(key);
    else next.set(key, value);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }
  /** Same URL param the Sort dropdown writes, so the header and the dropdown always agree. */
  const setSort = (value: string) => setParam("sort", value, "newest");
  const sortValue = SORT_OPTIONS.some((o) => o.value === query.sort) ? query.sort : "newest";

  const typeCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows) m.set(r.type, (m.get(r.type) ?? 0) + 1);
    return m;
  }, [rows]);
  const areaCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows) for (const a of r.areas) m.set(a, (m.get(a) ?? 0) + 1);
    return Object.keys(AREA_SHORT)
      .filter((a) => m.has(a))
      .map((a) => ({ value: a, label: AREA_SHORT[a], count: m.get(a) }));
  }, [rows]);
  const freeCount = useMemo(() => rows.filter((r) => r.oaUrl).length, [rows]);
  const eraCounts = useMemo(
    () =>
      eras.map((e) => ({
        ...e,
        count: applyQuery(rows, { ...emptyQuery, era: e.value }).length,
      })),
    [rows, eras],
  );

  const legacy = [
    query.year ? `year ${query.year}` : "",
    query.journal ? `venue containing "${query.journal}"` : "",
  ]
    .filter(Boolean)
    .join(" and ");

  const summary =
    filtered.length === rows.length
      ? `${rows.length} publications`
      : `${filtered.length} of ${rows.length} publications`;

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="max-w-[60ch]">
          <h2 className="type-h2-md text-ink">All publications</h2>
          <p className="mt-3 text-body text-ink-2">Every paper, report and book we have written, newest first.</p>
        </div>
        <ViewToggle view={view} onChange={(v) => setParam("view", v, "cards")} />
      </div>
      {/* The bar is a direct child of the same parent as the list, so sticky holds for the whole list. */}
      <FilterBar
        className="mb-6"
        search={{
          key: "search",
          label: "Search publications",
          placeholder: "Title, author or venue",
        }}
        groups={[
          {
            key: "era",
            label: "Years",
            allLabel: "All years",
            options: eraCounts,
            dropdown: true,
          },
          {
            key: "category",
            label: "Type",
            allLabel: "All types",
            options: TYPE_ORDER.filter((t) => typeCounts.has(t)).map((t) => ({
              value: t,
              label: TYPE_LABEL[t],
              count: typeCounts.get(t),
            })),
          },
          {
            key: "area",
            label: "Research area",
            allLabel: "All areas",
            options: areaCounts,
          },
          {
            key: "free",
            label: "Access",
            allLabel: "Any",
            options: [{ value: "1", label: "Free to read", count: freeCount }],
            dropdown: true,
          },
        ]}
        sort={{
          key: "sort",
          label: "Sort",
          options: SORT_OPTIONS.map((o) => ({
            value: o.value,
            label: o.label,
          })),
        }}
        summary={summary}
      />
      {legacy ? (
        <p className="-mt-3 mb-6 text-small text-ink-2">
          Also filtered by {legacy}.{" "}
          <TextLink href="/publications">Show all publications</TextLink>
        </p>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          title="No publications match these filters"
          description="Clear a filter or shorten the search to see more."
          action={
            <Button variant="secondary" href="/publications">
              Clear filters
            </Button>
          }
        />
      ) : (
        <>
          <div ref={listRef}>
            {view === "list" ? (
              <PublicationList items={visible} label="Publications" sort={sortValue} onSort={setSort} />
            ) : (
              <PaperGrid items={visible} label="Publications" />
            )}
          </div>
          {filtered.length > visible.length ? (
            <div className="flex flex-wrap items-center gap-4 pt-6">
              <Button
                variant="secondary"
                onClick={() => {
                  focusFrom.current = visible.length;
                  setShown({ signature, count: count + PAGE });
                }}
              >
                Show {Math.min(PAGE, filtered.length - visible.length)} more
              </Button>
              <p className="meta">
                Showing {visible.length} of {filtered.length}
              </p>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

const emptyQuery = {
  area: "",
  free: "",
  search: "",
  era: "",
  category: "",
  sort: "",
  year: "",
  journal: "",
};

/** Cards or list. Same look as the filter bar's segmented control. */
function ViewToggle({ view, onChange }: { view: "cards" | "list"; onChange: (v: "cards" | "list") => void }) {
  const options = [
    { value: "cards" as const, label: "Cards", icon: SquaresFour },
    { value: "list" as const, label: "List", icon: ListBullets },
  ];
  return (
    <div role="group" aria-label="Show publications as" className="inline-flex h-12 shrink-0 rounded border-2 border-line-strong p-0.5">
      {options.map(({ value, label, icon: Icon }) => {
        const on = view === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(value)}
            className={cn(
              "inline-flex items-center gap-2 whitespace-nowrap rounded-[2px] px-3.5 text-[15px] transition-colors duration-150 ease-road active:translate-y-px",
              on ? "bg-paint font-semibold text-on-paint" : "font-medium text-ink hover:bg-line",
            )}
          >
            <Icon size={18} weight={on ? "bold" : "regular"} aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
