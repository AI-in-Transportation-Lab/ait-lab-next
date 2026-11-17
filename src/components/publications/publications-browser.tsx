"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { FilterBar, useFilterParams } from "@/components/ui/filter-bar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { TextLink } from "@/components/ui/text-link";
import { PublicationList } from "./publication-item";
import {
  SORT_OPTIONS,
  TYPE_LABEL,
  TYPE_ORDER,
  applyQuery,
  type EraOption,
  type PublicationRow,
} from "./filters";

const PAGE = 30;

/**
 * Search, era, type and sort, all in the URL. Reads the old site's params too (search, era,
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
    year: get("year"),
    journal: get("journal"),
  };
  const filtered = useMemo(
    () => applyQuery(rows, query),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      rows,
      query.search,
      query.era,
      query.category,
      query.sort,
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

  /** Same URL param the Sort dropdown writes, so the header and the dropdown always agree. */
  function setSort(value: string) {
    const next = new URLSearchParams(window.location.search);
    if (value === "newest") next.delete("sort");
    else next.set("sort", value);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }
  const sortValue = SORT_OPTIONS.some((o) => o.value === query.sort) ? query.sort : "newest";

  const typeCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows) m.set(r.type, (m.get(r.type) ?? 0) + 1);
    return m;
  }, [rows]);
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
            label: "Era",
            allLabel: "All years",
            options: eraCounts,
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
            <PublicationList items={visible} label="Publications" sort={sortValue} onSort={setSort} />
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
  search: "",
  era: "",
  category: "",
  sort: "",
  year: "",
  journal: "",
};
