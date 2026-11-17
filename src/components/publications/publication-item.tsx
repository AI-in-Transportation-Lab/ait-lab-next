import { textLinkClass } from "@/components/ui/text-link";
import { cn } from "@/lib/cn";
import { ArrowDown, ArrowUp, ArrowsDownUp } from "@phosphor-icons/react/dist/ssr";
import { COLUMN_SORTS, TYPE_LABEL, type PublicationRow, type SortColumn } from "./filters";

/** One shared column template: year, paper, impact factor, citations. */
const COLS = "lg:grid-cols-[5.5rem_minmax(0,1fr)_8.5rem_7rem] lg:gap-x-8";

function Num({ value, label }: { value: number | undefined; label: string }) {
  return (
    <span className="font-mono text-body tabular text-ink">
      {value === undefined ? <span aria-hidden="true" className="text-ink-3">-</span> : value}
      <span className="sr-only">{value === undefined ? `${label} not available` : ` ${label}`}</span>
    </span>
  );
}

/**
 * One publication as a row. Year in display type on the left, title (linked), authors (two lines, full list on
 * hover) and venue in the middle, impact factor and citations in fixed columns on the right. Plain markup, no
 * hooks, so the server fallback and the client list render the same thing.
 */
export function PublicationItem({ pub }: { pub: PublicationRow }) {
  const mobileFacts = [TYPE_LABEL[pub.type]];
  if (pub.impactFactor !== undefined) mobileFacts.push(`Impact factor ${pub.impactFactor}`);
  if (pub.citations !== undefined) mobileFacts.push(`${pub.citations} ${pub.citations === 1 ? "citation" : "citations"}`);
  return (
    <li
      className={cn(
        "relative grid items-center gap-y-2 border-b border-line px-4 py-6 transition-colors duration-150 ease-road hover:bg-surface sm:px-5 lg:px-6",
        pub.url && "cursor-pointer",
        COLS,
      )}
    >
      <p className="font-display text-[2rem] font-semibold leading-none tabular text-ink-2 lg:text-[2.5rem]">
        {pub.year ? pub.year : <span className="text-ink-3 text-body font-sans">No year</span>}
      </p>
      <div className="min-w-0">
        <h3 className="text-body font-semibold leading-snug text-ink [overflow-wrap:anywhere]">
          {pub.url ? (
            // Stretched over the whole row, so the row is the click target (as on the project rows).
            <a
              href={pub.url}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                textLinkClass,
                "after:absolute after:inset-0 after:content-['']",
                "focus-visible:shadow-none focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-ink focus-visible:after:shadow-[inset_0_0_0_4px_var(--paint)]",
              )}
            >
              {pub.title}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : (
            pub.title
          )}
        </h3>
        {pub.authors ? (
          <p title={pub.authors} className="clamp-fit-2 mt-1.5 text-small text-ink-2">
            {pub.authors}
          </p>
        ) : null}
        {pub.venue ? <p className="meta mt-1.5 [overflow-wrap:anywhere]">{pub.venue}</p> : null}
        <p className="meta mt-1.5 lg:hidden">{mobileFacts.join(" · ")}</p>
      </div>
      <p className="hidden text-right lg:block">
        <Num value={pub.impactFactor} label="impact factor" />
      </p>
      <p className="hidden text-right lg:block">
        <Num value={pub.citations} label="citations" />
      </p>
    </li>
  );
}

function SortButton({
  col,
  sort,
  onSort,
  align = "left",
}: {
  col: SortColumn;
  sort?: string;
  onSort: (value: string) => void;
  align?: "left" | "right";
}) {
  const c = COLUMN_SORTS[col];
  const dir = sort === c.asc ? "asc" : sort === c.desc ? "desc" : null;
  return (
    <button
      type="button"
      onClick={() => onSort(dir ? (dir === "asc" ? c.desc : c.asc) : c.first === "asc" ? c.asc : c.desc)}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded px-2 text-meta font-medium transition-colors duration-150 ease-road hover:bg-surface hover:text-ink active:translate-y-px",
        align === "right" ? "-mr-2" : "-ml-2",
        dir ? "text-ink" : "text-ink-3",
      )}
    >
      {c.label}
      <span aria-hidden="true" className="inline-flex size-4 items-center justify-center">
        {dir === "asc" ? (
          <ArrowUp size={14} weight="bold" className="text-paint-ink" />
        ) : dir === "desc" ? (
          <ArrowDown size={14} weight="bold" className="text-paint-ink" />
        ) : (
          <ArrowsDownUp size={14} className="opacity-60" />
        )}
      </span>
      <span className="sr-only">
        {dir ? `, sorted ${dir === "asc" ? "ascending" : "descending"}. Activate to reverse.` : ". Activate to sort."}
      </span>
    </button>
  );
}

/**
 * Column heads, shown from lg where the columns exist. With `onSort` each head is a button (first click sorts,
 * the next reverses) and `aria-sort` sits on the header cell. Title and Venue share the middle column.
 * Without `onSort` (the server fallback) the labels are plain text.
 */
function ListHead({ sort, onSort }: { sort?: string; onSort?: (value: string) => void }) {
  const ariaSort = (cols: SortColumn[]) => {
    if (!onSort) return undefined;
    for (const col of cols) {
      if (sort === COLUMN_SORTS[col].asc) return "ascending" as const;
      if (sort === COLUMN_SORTS[col].desc) return "descending" as const;
    }
    return "none" as const;
  };
  const cell = (cols: SortColumn[], align: "left" | "right" = "left") => (
    <div
      role="columnheader"
      aria-sort={ariaSort(cols)}
      className={cn("flex min-w-0 flex-wrap items-center gap-x-3", align === "right" && "justify-end")}
    >
      {cols.map((col) =>
        onSort ? (
          <SortButton key={col} col={col} sort={sort} onSort={onSort} align={align} />
        ) : (
          <span key={col} className="meta inline-flex min-h-11 items-center">
            {COLUMN_SORTS[col].label}
          </span>
        ),
      )}
    </div>
  );
  return (
    <div role="table" aria-label="Sort publications by column" className="hidden lg:block">
      <div role="rowgroup">
        <div role="row" className={cn("grid items-center border-b border-line-strong px-4 sm:px-5 lg:px-6", COLS)}>
          {cell(["year"])}
          {cell(["title", "venue"])}
          {cell(["impact"], "right")}
          {cell(["citations"], "right")}
        </div>
      </div>
    </div>
  );
}

export function PublicationList({
  items,
  label,
  sort,
  onSort,
}: {
  items: PublicationRow[];
  label: string;
  sort?: string;
  onSort?: (value: string) => void;
}) {
  return (
    <div>
      <ListHead sort={sort} onSort={onSort} />
      <ol aria-label={label} className="m-0 list-none border-t border-line-strong p-0 lg:border-t-0">
        {items.map((p) => (
          <PublicationItem key={p.id} pub={p} />
        ))}
      </ol>
    </div>
  );
}

/**
 * Server fallback for the browser. The first `head` rows use the full row markup so the first paint matches
 * the client list. The rest are compact one-line rows: every paper stays in the HTML for people without
 * JavaScript and for search engines, but the page payload stays small. content-visibility lets the browser
 * skip layout for the off-screen rows, which keeps the first load light.
 */
export function PublicationFallback({ items, label, head = 30 }: { items: PublicationRow[]; label: string; head?: number }) {
  const rest = items.slice(head);
  return (
    <div>
      <PublicationList items={items.slice(0, head)} label={label} />
      {rest.length ? (
        <ol aria-label={`${label}, more`} start={head + 1} className="m-0 list-none p-0 text-small text-ink-2">
          {rest.map((p) => (
            <li key={p.id} className="border-b border-line py-3 [overflow-wrap:anywhere] [content-visibility:auto] [contain-intrinsic-size:auto_3rem]">
              <a href={p.url || undefined} className={cn(textLinkClass, "font-medium text-ink")}>
                {p.title}
              </a>
              {[p.venue, p.year || null].filter(Boolean).length ? (
                <span className="meta ml-2">{[p.venue, p.year || null].filter(Boolean).join(", ")}</span>
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
