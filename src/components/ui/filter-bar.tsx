"use client";

import { Suspense, useCallback, useEffect, useId, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CaretDown, Check, Funnel, X } from "@phosphor-icons/react/dist/ssr";
import { SearchField } from "./search-field";
import { cn } from "@/lib/cn";

export type FilterOption = { value: string; label: string; count?: number };

export type FilterGroup = {
  /** URL search param name, for example "status". */
  key: string;
  /** Group name, shown on the dropdown button and announced to screen readers. */
  label: string;
  options: FilterOption[];
  /** "single" allows one value or none. "multi" joins values with commas. Default single. */
  mode?: "single" | "multi";
  /** Adds a first "All" option (label given here, for example "All years") that clears the group. */
  allLabel?: string;
  /** Keep the inline segmented control even with more than 3 options (short labels only, like days). */
  segmented?: boolean;
  /** Always a dropdown, even with 3 options or fewer (keeps a long toolbar on one line). */
  dropdown?: boolean;
};

export type FilterSearch = {
  /** URL search param name, usually "q". */
  key: string;
  label: string;
  placeholder?: string;
};

export type FilterSort = {
  /** URL search param name, usually "sort". */
  key: string;
  label?: string;
  options: FilterOption[];
  /** Value used when the param is absent. Defaults to the first option. Selecting it removes the param. */
  defaultValue?: string;
};

type FilterBarProps = {
  groups?: FilterGroup[];
  search?: FilterSearch;
  /** Compact sort dropdown on the right. Not counted as an active filter. */
  sort?: FilterSort;
  /** Result count shown under the toolbar, for example "33 of 91 projects". Pass a ready string. */
  summary?: string;
  /** Turn off the sticky behavior. */
  sticky?: boolean;
  className?: string;
};

/**
 * Read filter state from the URL in a client list component.
 * Must sit under a <Suspense> boundary (FilterBar adds its own).
 * Values for "multi" groups are comma separated, so use getAll().
 */
export function useFilterParams() {
  const params = useSearchParams();
  const get = useCallback((key: string) => params.get(key) ?? "", [params]);
  const getAll = useCallback(
    (key: string) => (params.get(key) ?? "").split(",").filter(Boolean),
    [params],
  );
  return { get, getAll, params };
}

/** Segmented control is used for groups of up to 3 options. */
const SEGMENTED_MAX = 3;

const triggerClass =
  "inline-flex h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded border-2 bg-transparent px-4 text-[15px] font-medium text-ink " +
  "transition-[background-color,border-color] duration-150 ease-road hover:border-ink hover:bg-surface active:translate-y-px";

function CheckBox({ checked, radio }: { checked: boolean; radio?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-5 shrink-0 items-center justify-center border-2",
        radio ? "rounded-full" : "rounded-[3px]",
        checked ? "border-paint bg-paint text-on-paint" : "border-line-strong",
      )}
    >
      {checked ? <Check size={12} weight="bold" /> : null}
    </span>
  );
}

type PopoverOption = FilterOption & { all?: boolean };

/** One dropdown with a listbox. Arrows move, Space and Enter toggle, Escape closes and returns focus. */
function Dropdown({
  label,
  buttonText,
  active,
  options,
  selected,
  multi,
  onPick,
  align = "left",
}: {
  label: string;
  buttonText: React.ReactNode;
  active: boolean;
  options: PopoverOption[];
  selected: string[];
  multi: boolean;
  onPick: (value: string, all?: boolean) => void;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();

  const isSelected = (o: PopoverOption) => (o.all ? selected.length === 0 : selected.includes(o.value));

  useEffect(() => {
    if (!open) return;
    const items = list.current?.querySelectorAll<HTMLElement>('[role="option"]');
    const first = Array.from(items ?? []).find((el) => el.getAttribute("aria-selected") === "true") ?? items?.[0];
    first?.focus();
    const onPointer = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  function onKeyDown(e: React.KeyboardEvent) {
    const items = Array.from(list.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(i + 1) % items.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[(i - 1 + items.length) % items.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      items[items.length - 1]?.focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      button.current?.focus();
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div ref={wrap} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={cn(triggerClass, active || open ? "border-ink" : "border-line-strong")}
      >
        {buttonText}
        <CaretDown
          size={14}
          weight="bold"
          aria-hidden="true"
          className={cn("transition-transform duration-150 ease-road", open && "rotate-180")}
        />
      </button>
      {open ? (
        <ul
          ref={list}
          id={id}
          role="listbox"
          aria-label={label}
          aria-multiselectable={multi}
          onKeyDown={onKeyDown}
          className={cn(
            "absolute top-full z-50 mt-2 max-h-80 min-w-60 overflow-y-auto rounded border border-line-strong bg-raised p-1.5 shadow-menu",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {options.map((o) => {
            const sel = isSelected(o);
            return (
              <li key={o.all ? "__all" : o.value} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={sel}
                  tabIndex={-1}
                  onClick={() => {
                    onPick(o.value, o.all);
                    if (!multi) {
                      setOpen(false);
                      button.current?.focus();
                    }
                  }}
                  className="flex min-h-11 w-full items-center gap-3 rounded px-3 text-left text-small text-ink hover:bg-line focus-visible:bg-line"
                >
                  <CheckBox checked={sel} radio={!multi} />
                  <span className="flex-1">{o.label}</span>
                  {o.count !== undefined ? (
                    <span className="font-mono text-meta tabular text-ink-3">{o.count}</span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function Segmented({
  group,
  active,
  onPick,
}: {
  group: FilterGroup;
  active: string[];
  onPick: (value: string, all?: boolean) => void;
}) {
  const items: PopoverOption[] = [
    ...(group.allLabel ? [{ value: "", label: group.allLabel, all: true }] : []),
    ...group.options,
  ];
  return (
    <div role="group" aria-label={group.label} className="inline-flex h-12 shrink-0 rounded border-2 border-line-strong p-0.5">
      {items.map((o) => {
        const on = o.all ? active.length === 0 : active.includes(o.value);
        return (
          <button
            key={o.all ? "__all" : o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(o.value, o.all)}
            className={cn(
              "inline-flex items-center gap-2 whitespace-nowrap rounded-[2px] px-3.5 text-[15px] transition-colors duration-150 ease-road",
              on ? "bg-paint font-semibold text-on-paint" : "font-medium text-ink hover:bg-line",
            )}
          >
            {o.label}
            {o.count !== undefined ? <span className="font-mono text-meta tabular opacity-70">{o.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

function FilterBarInner({ groups = [], search, sort, summary, sticky = true, className }: FilterBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [query, setQuery] = useState(() => (search ? (params.get(search.key) ?? "") : ""));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  // The bottom sheet is a modal dialog: lock page scroll while it is open, close it if the viewport grows to md.
  useEffect(() => {
    if (!sheetOpen) return;
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => {
      if (mq.matches) sheet.current?.close();
    };
    mq.addEventListener("change", onChange);
    return () => {
      root.style.overflow = prev;
      mq.removeEventListener("change", onChange);
    };
  }, [sheetOpen]);

  // Keep the search box in step with the URL when it changes from outside (back, forward, a link).
  const urlQuery = search ? (params.get(search.key) ?? "") : "";
  useEffect(() => {
    if (timer.current) return;
    setQuery((q) => (q.trim() === urlQuery ? q : urlQuery));
  }, [urlQuery]);

  const push = useCallback(
    (mutate: (next: URLSearchParams) => void) => {
      const next = new URLSearchParams(window.location.search);
      mutate(next);
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname],
  );

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function onSearch(value: string) {
    if (!search) return;
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      push((n) => {
        if (value.trim()) n.set(search.key, value.trim());
        else n.delete(search.key);
      });
    }, 200);
  }

  function pick(group: FilterGroup, value: string, all?: boolean) {
    push((n) => {
      if (all) {
        n.delete(group.key);
        return;
      }
      const current = (n.get(group.key) ?? "").split(",").filter(Boolean);
      let nextValues: string[];
      if (group.mode === "multi") {
        nextValues = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
      } else {
        nextValues = current.includes(value) ? [] : [value];
      }
      if (nextValues.length) n.set(group.key, nextValues.join(","));
      else n.delete(group.key);
    });
  }

  const activeOf = (g: FilterGroup) => (params.get(g.key) ?? "").split(",").filter(Boolean);
  const activeChips = groups.flatMap((g) =>
    activeOf(g).map((v) => ({ group: g, value: v, label: g.options.find((o) => o.value === v)?.label ?? v })),
  );
  const searchValue = search ? (params.get(search.key) ?? "") : "";
  const activeCount = activeChips.length;
  const anyActive = activeCount > 0 || searchValue !== "";

  function clearAll() {
    setQuery("");
    push((n) => {
      groups.forEach((g) => n.delete(g.key));
      if (search) n.delete(search.key);
    });
  }

  const sortDefault = sort ? (sort.defaultValue ?? sort.options[0]?.value ?? "") : "";
  const sortValue = sort ? (params.get(sort.key) ?? sortDefault) : "";
  const sortLabel = sort?.options.find((o) => o.value === sortValue)?.label ?? "";

  const inlineGroups = groups.filter((g) => g.dropdown || (g.options.length > SEGMENTED_MAX && !g.segmented) || g.options.length === 0);
  const results = summary?.match(/^\s*([\d,]+)/)?.[1];

  function dropdownFor(g: FilterGroup, align: "left" | "right" = "left") {
    const act = activeOf(g);
    const opts: PopoverOption[] = [
      ...(g.allLabel ? [{ value: "", label: g.allLabel, all: true }] : []),
      ...g.options,
    ];
    return (
      <Dropdown
        key={g.key}
        label={g.label}
        active={act.length > 0}
        multi={g.mode === "multi"}
        options={opts}
        selected={act}
        onPick={(v, all) => pick(g, v, all)}
        align={align}
        buttonText={
          <>
            <span>{g.label}</span>
            {act.length > 0 ? (
              <span className="font-mono text-meta tabular text-paint-ink">
                {act.length === 1 && g.mode !== "multi"
                  ? `· ${g.options.find((o) => o.value === act[0])?.label ?? act[0]}`
                  : `· ${act.length}`}
              </span>
            ) : null}
          </>
        }
      />
    );
  }

  return (
    <div
      className={cn(
        "relative z-30 flex flex-col gap-3 py-3",
        sticky && "md:sticky md:top-[65px]",
        // Full-bleed solid backing with a bottom hairline.
        "before:pointer-events-none before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:border-b before:border-line before:bg-bg",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3">
        {search ? (
          <SearchField
            label={search.label}
            placeholder={search.placeholder}
            value={query}
            onChange={onSearch}
            className="w-full min-w-0 md:w-auto md:flex-1 md:basis-72 md:max-w-xl"
          />
        ) : null}

        {/* Desktop: one control per group. */}
        <div className="hidden flex-wrap items-center gap-3 lg:flex">
          {groups.map((g) =>
            inlineGroups.includes(g) ? (
              dropdownFor(g)
            ) : (
              <Segmented key={g.key} group={g} active={activeOf(g)} onPick={(v, all) => pick(g, v, all)} />
            ),
          )}
        </div>

        {/* Mobile: one Filters button that opens a bottom sheet. */}
        {groups.length ? (
          <button
            type="button"
            onClick={() => {
              sheet.current?.showModal();
              setSheetOpen(true);
            }}
            className={cn(triggerClass, "lg:hidden", activeCount ? "border-ink" : "border-line-strong")}
          >
            <Funnel size={18} weight="bold" aria-hidden="true" />
            <span>Filters</span>
            {activeCount ? <span className="font-mono text-meta tabular text-paint-ink">({activeCount})</span> : null}
          </button>
        ) : null}

        {sort ? (
          <div className="md:ml-auto">
            <Dropdown
              label={sort.label ?? "Sort"}
              active={false}
              multi={false}
              align="right"
              options={sort.options}
              selected={[sortValue]}
              onPick={(v) =>
                push((n) => {
                  if (v === sortDefault) n.delete(sort.key);
                  else n.set(sort.key, v);
                })
              }
              buttonText={
                <>
                  <span className="text-ink-2">{sort.label ?? "Sort"}:</span>
                  <span>{sortLabel}</span>
                </>
              }
            />
          </div>
        ) : null}
      </div>

      {anyActive || summary ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {summary ? (
            <p className="meta" role="status" aria-live="polite">
              {summary}
            </p>
          ) : null}
          {anyActive ? (
            <>
              <ul className="flex flex-wrap items-center gap-2" aria-label="Active filters">
                {searchValue && search ? (
                  <li>
                    <button
                      type="button"
                      onClick={() => onSearch("")}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border-2 border-paint bg-paint/10 pl-3.5 pr-2.5 text-small text-ink hover:bg-paint/20"
                      aria-label={`Remove search ${searchValue}`}
                    >
                      <span className="max-w-40 truncate">“{searchValue}”</span>
                      <X size={14} weight="bold" aria-hidden="true" />
                    </button>
                  </li>
                ) : null}
                {activeChips.map((c) => (
                  <li key={`${c.group.key}:${c.value}`}>
                    <button
                      type="button"
                      onClick={() => pick(c.group, c.value)}
                      aria-label={`Remove ${c.group.label} filter ${c.label}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border-2 border-paint bg-paint/10 pl-3.5 pr-2.5 text-small text-ink hover:bg-paint/20"
                    >
                      <span>{c.label}</span>
                      <X size={14} weight="bold" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={clearAll}
                className="min-h-9 text-small font-medium text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink hover:[text-decoration-style:dashed]"
              >
                Clear all
              </button>
            </>
          ) : null}
        </div>
      ) : null}

      <dialog
        ref={sheet}
        aria-label="Filters"
        onClose={() => setSheetOpen(false)}
        onClick={(e) => {
          if (e.target === sheet.current) sheet.current?.close();
        }}
        className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[88dvh] w-full max-w-none overflow-y-auto rounded-t-[14px] border-t-2 border-line-strong bg-raised p-0 text-ink backdrop:bg-black/70 lg:hidden"
      >
        <div className="flex items-center justify-between px-4 pt-4">
          <h2 className="type-h3">Filters</h2>
          <button
            type="button"
            onClick={() => sheet.current?.close()}
            aria-label="Close filters"
            className="inline-flex size-11 items-center justify-center rounded text-ink hover:bg-line"
          >
            <X size={20} weight="bold" aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-col gap-6 px-4 pb-4 pt-2">
          {groups.map((g) => {
            const act = activeOf(g);
            const multi = g.mode === "multi";
            const opts: PopoverOption[] = [
              ...(g.allLabel ? [{ value: "", label: g.allLabel, all: true }] : []),
              ...g.options,
            ];
            return (
              <fieldset key={g.key} className="m-0 min-w-0 border-0 p-0">
                <legend className="mb-1 text-small font-semibold text-ink-2">{g.label}</legend>
                <ul>
                  {opts.map((o) => {
                    const on = o.all ? act.length === 0 : act.includes(o.value);
                    return (
                      <li key={o.all ? "__all" : o.value}>
                        <button
                          type="button"
                          role={multi ? "checkbox" : "radio"}
                          aria-checked={on}
                          onClick={() => pick(g, o.value, o.all)}
                          className="flex min-h-12 w-full items-center gap-3 border-b border-line text-left text-body"
                        >
                          <CheckBox checked={on} radio={!multi} />
                          <span className="flex-1">{o.label}</span>
                          {o.count !== undefined ? (
                            <span className="font-mono text-meta tabular text-ink-3">{o.count}</span>
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            );
          })}
        </div>
        <div className="sticky bottom-0 flex gap-3 border-t border-line bg-raised p-4">
          {anyActive ? (
            <button
              type="button"
              onClick={clearAll}
              className="min-h-12 px-3 text-small font-semibold text-ink-2 underline underline-offset-4"
            >
              Clear all
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => sheet.current?.close()}
            className="min-h-12 flex-1 rounded border-2 border-paint bg-paint px-5 text-[15px] font-bold text-on-paint active:translate-y-px"
          >
            {results ? `Show ${results} results` : "Show results"}
          </button>
        </div>
      </dialog>
    </div>
  );
}

function FilterBarFallback({ groups = [], search, sticky = true, className }: FilterBarProps) {
  return (
    <div className={cn("flex flex-wrap gap-3 py-3", sticky && "md:sticky md:top-[65px]", className)} aria-hidden="true">
      {search ? <div className="h-12 w-full rounded border-2 border-line bg-surface md:max-w-xl md:flex-1" /> : null}
      {groups.map((g) => (
        <div key={g.key} className="hidden h-12 w-32 rounded border-2 border-line lg:block" />
      ))}
    </div>
  );
}

/**
 * A compact toolbar: search, one dropdown per filter group (segmented control for 3 options or fewer),
 * optional sort on the right, then removable active-filter chips, the result count and "Clear all".
 * State lives in the URL, so a filtered view can be shared. Sticky under the nav from md up (not on phones, where it would take a quarter of the screen). On phones the groups
 * move into a "Filters" bottom sheet. The list that reads the filters lives in a client component that
 * calls useFilterParams().
 */
export function FilterBar(props: FilterBarProps) {
  return (
    <Suspense fallback={<FilterBarFallback {...props} />}>
      <FilterBarInner {...props} />
    </Suspense>
  );
}
