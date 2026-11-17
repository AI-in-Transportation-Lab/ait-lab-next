"use client";

import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Article,
  BookOpen,
  ChalkboardTeacher,
  File,
  GraduationCap,
  MagnifyingGlass,
  Megaphone,
  Path,
  Presentation,
  Scroll,
  User,
  Wrench,
  X,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { RouteShield } from "@/components/ui/route-shield";
import { cn } from "@/lib/cn";
import { loadIndex } from "@/lib/search/client";
import { matchRanges, search, tokenize, type Entry } from "@/lib/search/score";
import type { SearchType } from "@/lib/search/types";

const PER_GROUP = 5;

type GroupKey = "project" | "area" | "tool" | "person" | "story" | "pub" | "news" | "trb" | "thesis" | "course" | "page";

const GROUPS: { key: GroupKey; label: string; types: SearchType[] }[] = [
  { key: "project", label: "Projects", types: ["project"] },
  { key: "area", label: "Research areas", types: ["area"] },
  { key: "tool", label: "Tools", types: ["tool"] },
  { key: "person", label: "People", types: ["person", "alumni"] },
  { key: "story", label: "Paper stories", types: ["story"] },
  { key: "pub", label: "Publications", types: ["pub"] },
  { key: "news", label: "News", types: ["news"] },
  { key: "trb", label: "TRB 2026", types: ["trb"] },
  { key: "thesis", label: "Theses", types: ["thesis"] },
  { key: "course", label: "Courses", types: ["course"] },
  { key: "page", label: "Pages", types: ["page"] },
];
const GROUP_OF = new Map<SearchType, GroupKey>(GROUPS.flatMap((g) => g.types.map((t) => [t, g.key] as const)));

const ICONS: Record<SearchType, Icon> = {
  page: File,
  area: Path,
  project: File,
  tool: Wrench,
  person: User,
  alumni: GraduationCap,
  story: BookOpen,
  thesis: Scroll,
  course: ChalkboardTeacher,
  news: Megaphone,
  trb: Presentation,
  pub: Article,
};

const JUMP_HREFS = ["/projects", "/research", "/tools", "/publications", "/story", "/team", "/news", "/trbam2026", "/about"];

type Group = { key: string; label: string; total: number; shown: Entry[]; hasMore: boolean };
type Row =
  | { kind: "item"; id: string; entry: Entry; groupKey: string }
  | { kind: "more"; id: string; groupKey: string; total: number };

const rank = (key: string, top: number, order: number) => (key === "page" && top >= 1100 ? -1 : order);

function buildGroups(entries: Entry[], query: string, expanded: Set<string>): Group[] {
  const toks = tokenize(query);
  if (!toks.length) {
    const jump = JUMP_HREFS.map((h) => entries.find((e) => e.type === "page" && e.href === h)).filter(Boolean) as Entry[];
    const ongoing = entries.filter((e) => e.type === "project" && e.ongoing);
    return [
      { key: "jump", label: "Jump to", total: jump.length, shown: jump, hasMore: false },
      {
        key: "ongoing",
        label: "Ongoing projects",
        total: ongoing.length,
        shown: expanded.has("ongoing") ? ongoing : ongoing.slice(0, PER_GROUP),
        hasMore: !expanded.has("ongoing") && ongoing.length > PER_GROUP,
      },
    ];
  }
  const scored = search(entries, query);
  const buckets = new Map<GroupKey, typeof scored>();
  for (const s of scored) {
    const k = GROUP_OF.get(s.e.type)!;
    const b = buckets.get(k);
    if (b) b.push(s);
    else buckets.set(k, [s]);
  }
  return GROUPS.filter((g) => buckets.has(g.key))
    .map((g, order) => ({ g, order, top: buckets.get(g.key)![0]!.score }))
    // Fixed order, except a strong title match on a page ("team") leads.
    .sort((a, b) => rank(a.g.key, a.top, a.order) - rank(b.g.key, b.top, b.order))
    .map(({ g }) => {
      const list = buckets.get(g.key)!.map((s) => s.e);
      const open = expanded.has(g.key);
      return {
        key: g.key,
        label: g.label,
        total: list.length,
        shown: open ? list : list.slice(0, PER_GROUP),
        hasMore: !open && list.length > PER_GROUP,
      };
    });
}

function Highlight({ text, toks }: { text: string; toks: string[] }) {
  const ranges = matchRanges(text, toks);
  if (!ranges.length) return <>{text}</>;
  const out: React.ReactNode[] = [];
  let at = 0;
  ranges.forEach(([a, b], i) => {
    if (a > at) out.push(text.slice(at, a));
    out.push(
      <mark
        key={i}
        className="bg-transparent font-semibold text-ink underline decoration-paint decoration-2 underline-offset-[3px]"
      >
        {text.slice(a, b)}
      </mark>,
    );
    at = b;
  });
  if (at < text.length) out.push(text.slice(at));
  return <>{out}</>;
}

function Keycap({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-line-strong px-1 font-mono text-meta text-ink-2">
      {children}
    </kbd>
  );
}

function Leading({ entry }: { entry: Entry }) {
  if (entry.type === "project") {
    return (
      <span aria-hidden="true" className="flex w-8 shrink-0 items-center justify-center">
        <RouteShield number={entry.number} initials={entry.initials} size="sm" />
      </span>
    );
  }
  const I = ICONS[entry.type];
  return (
    <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded border border-line text-ink-2">
      <I size={16} weight="bold" />
    </span>
  );
}

export function SearchPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const uid = useId();
  const listId = `${uid}-list`;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [active, setActive] = useState(0);

  // Open as a native modal dialog: focus trap, inert page, Escape. Restore focus on unmount.
  useLayoutEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    const prev = document.activeElement as HTMLElement | null;
    const root = document.documentElement;
    const scrollbar = window.innerWidth - root.clientWidth;
    const prevOverflow = root.style.overflow;
    const prevPad = root.style.paddingRight;
    root.style.overflow = "hidden";
    if (scrollbar > 0) root.style.paddingRight = `${scrollbar}px`;
    if (!dlg.open) dlg.showModal();
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && panelRef.current?.animate) {
      panelRef.current.animate(
        [
          { opacity: 0, transform: "translateY(8px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 150, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
      );
    }
    return () => {
      root.style.overflow = prevOverflow;
      root.style.paddingRight = prevPad;
      if (dlg.open) dlg.close();
      if (prev && document.contains(prev)) prev.focus();
    };
  }, []);

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    loadIndex().then(
      (e) => live && setEntries(e),
      () => live && setError(true),
    );
    return () => {
      live = false;
    };
  }, [attempt]);
  const load = () => {
    setError(false);
    setEntries(null);
    setAttempt((n) => n + 1);
  };

  const toks = useMemo(() => tokenize(query), [query]);
  const groups = useMemo(() => (entries ? buildGroups(entries, query, expanded) : []), [entries, query, expanded]);
  const rows = useMemo(() => {
    const r: Row[] = [];
    for (const g of groups) {
      g.shown.forEach((entry) => r.push({ kind: "item", id: `${uid}-o${r.length}`, entry, groupKey: g.key }));
      if (g.hasMore) r.push({ kind: "more", id: `${uid}-o${r.length}`, groupKey: g.key, total: g.total });
    }
    return r;
  }, [groups, uid]);

  const resultCount = useMemo(() => (toks.length ? groups.reduce((n, g) => n + g.total, 0) : 0), [groups, toks]);
  const activeRow = rows[Math.min(active, rows.length - 1)];

  useEffect(() => {
    if (!activeRow) return;
    document.getElementById(activeRow.id)?.scrollIntoView({ block: "nearest" });
  }, [activeRow]);

  const go = useCallback(
    (entry: Entry, newTab: boolean) => {
      if (entry.external || newTab) {
        window.open(entry.href, "_blank", "noopener,noreferrer");
        return;
      }
      router.push(entry.href);
      onClose();
    },
    [router, onClose],
  );

  const expand = (key: string) => setExpanded((s) => new Set(s).add(key));

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!rows.length) return;
      const d = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (Math.min(a, rows.length - 1) + d + rows.length) % rows.length);
    } else if (e.key === "Home" && e.target === inputRef.current && e.ctrlKey) {
      setActive(0);
    } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      if (!activeRow) return;
      e.preventDefault();
      if (activeRow.kind === "more") expand(activeRow.groupKey);
      else go(activeRow.entry, e.metaKey || e.ctrlKey);
    }
  };

  const noResults = entries && toks.length > 0 && resultCount === 0;
  const status = !entries
    ? error
      ? "Search is unavailable"
      : "Loading search"
    : toks.length
      ? resultCount === 0
        ? "No results"
        : `${resultCount} ${resultCount === 1 ? "result" : "results"}`
      : "";

  return (
    <dialog
      ref={dialogRef}
      aria-label="Search the site"
      // Strict Mode re-mounts close and reopen the dialog; only a close that stuck counts.
      onClose={(e) => {
        if (!e.currentTarget.open) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={cn(
        "fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 text-ink",
        "backdrop:bg-[rgb(8_9_10/0.82)]",
      )}
    >
      <div
        ref={panelRef}
        onKeyDown={onKeyDown}
        className={cn(
          "mx-auto flex h-dvh w-full flex-col overflow-hidden border-line-strong bg-raised",
          "sm:mt-[12vh] sm:h-auto sm:max-h-[min(72vh,680px)] sm:w-[640px] sm:max-w-[calc(100vw-32px)] sm:rounded sm:border",
        )}
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <MagnifyingGlass size={20} weight="bold" aria-hidden="true" className="shrink-0 text-ink-2" />
          <input
            ref={inputRef}
            autoFocus
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeRow?.id}
            aria-label="Search projects, people, tools, papers"
            placeholder="Search the site"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            className="h-14 min-w-0 flex-1 bg-transparent text-[18px] text-ink outline-none placeholder:text-ink-3 focus:shadow-none focus-visible:shadow-none focus-visible:outline-none"
          />
          <span aria-hidden="true" className="shrink-0 font-mono text-meta text-ink-3">
            {toks.length && entries ? `${resultCount} ${resultCount === 1 ? "result" : "results"}` : ""}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded text-ink-2 hover:text-ink sm:hidden"
          >
            <X size={20} weight="bold" aria-hidden="true" />
          </button>
        </div>
        <div role="status" aria-live="polite" className="sr-only">
          {status}
        </div>

        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-2 sm:min-h-[200px]">
          {!entries && !error ? (
            <div aria-hidden="true" className="space-y-1 px-4 py-2">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="flex items-center gap-3 py-2">
                  <div className="size-8 rounded bg-surface" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 rounded bg-surface" style={{ width: `${70 - ((i * 9) % 30)}%` }} />
                    <div className="h-3 w-1/3 rounded bg-surface" />
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {error ? (
            <div className="px-4 py-10 text-center">
              <p className="text-ink">The search index did not load.</p>
              <button
                type="button"
                onClick={load}
                className="mt-4 inline-flex h-10 items-center rounded border border-line-strong px-4 text-[15px] text-ink hover:border-ink"
              >
                Try again
              </button>
            </div>
          ) : null}

          {noResults ? (
            <div className="px-4 py-10 text-center">
              <p className="break-words text-ink">No results for &ldquo;{query.trim()}&rdquo;</p>
              <p className="mt-2 text-small text-ink-2">Try fewer words, or browse.</p>
              <div className="mt-4 flex justify-center gap-3">
                {[
                  ["Projects", "/projects"],
                  ["Publications", "/publications"],
                ].map(([label, href]) => (
                  <a
                    key={href}
                    href={href}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                      e.preventDefault();
                      router.push(href!);
                      onClose();
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded border border-line-strong px-4 text-[15px] text-ink hover:border-ink"
                  >
                    {label}
                    <ArrowRight size={14} weight="bold" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          ) : null}

          {entries && !noResults ? (
            <div id={listId} role="listbox" aria-label={toks.length ? "Search results" : "Suggestions"}>
              {groups.map((g) => {
                const hid = `${uid}-h-${g.key}`;
                return (
                  <div key={g.key} role="group" aria-labelledby={hid} className="pb-1">
                    <div id={hid} className="px-4 pb-1 pt-3 font-mono text-meta text-ink-3">
                      {g.label}
                      {toks.length ? <span className="ml-2">{g.total}</span> : null}
                    </div>
                    {rows
                      .filter((r) => r.groupKey === g.key)
                      .map((r) => {
                        const isActive = r.id === activeRow?.id;
                        const base = cn(
                          "flex w-full items-center gap-3 px-4 py-2 text-left outline-none",
                          isActive ? "bg-surface shadow-[inset_2px_0_0_var(--paint)]" : "",
                        );
                        if (r.kind === "more") {
                          return (
                            <div
                              key={r.id}
                              id={r.id}
                              role="option"
                              aria-selected={isActive}
                              onMouseMove={() => setActive(rows.indexOf(r))}
                              onClick={() => expand(r.groupKey)}
                              className={cn(base, "cursor-pointer text-small text-ink-2")}
                            >
                              <span className="flex w-8 shrink-0" aria-hidden="true" />
                              Show all {r.total}
                            </div>
                          );
                        }
                        const e = r.entry;
                        return (
                          <a
                            key={r.id}
                            id={r.id}
                            role="option"
                            aria-selected={isActive}
                            tabIndex={-1}
                            href={e.href}
                            target={e.external ? "_blank" : undefined}
                            rel={e.external ? "noopener noreferrer" : undefined}
                            onMouseMove={() => setActive(rows.indexOf(r))}
                            onClick={(ev) => {
                              if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button !== 0) return;
                              if (e.external) return;
                              ev.preventDefault();
                              go(e, false);
                            }}
                            className={cn(base, "no-underline")}
                          >
                            <Leading entry={e} />
                            <span className="min-w-0 flex-1">
                              <span title={e.title} className={cn("block truncate text-[15px] leading-snug", isActive ? "text-ink" : "text-ink-2")}>
                                <Highlight text={e.title} toks={toks} />
                              </span>
                              {e.sub ? (
                                <span className="block truncate text-small text-ink-3">
                                  <Highlight text={e.sub} toks={toks} />
                                </span>
                              ) : null}
                            </span>
                            {e.external ? (
                              <ArrowUpRight size={16} weight="bold" aria-hidden="true" className="shrink-0 text-ink-3" />
                            ) : isActive ? (
                              <span aria-hidden="true" className="hidden shrink-0 sm:block">
                                <Keycap>{"↵"}</Keycap>
                              </span>
                            ) : null}
                          </a>
                        );
                      })}
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>

        <div
          aria-hidden="true"
          className="hidden items-center gap-4 border-t border-line px-4 py-2.5 text-small text-ink-3 sm:flex"
        >
          <span className="inline-flex items-center gap-1.5">
            <Keycap>{"↑"}</Keycap>
            <Keycap>{"↓"}</Keycap>
            to move
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Keycap>{"↵"}</Keycap>
            to open
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Keycap>esc</Keycap>
            to close
          </span>
        </div>
      </div>
    </dialog>
  );
}
