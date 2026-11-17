import { ArrowDown, ArrowUp, ArrowsDownUp } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";

export type SortDir = "asc" | "desc" | null;

/**
 * A sortable column head button: label, a 14px direction arrow (yellow when active) and screen-reader copy.
 * Presses 1px like a button. Put `aria-sort` on the header cell around it, and keep the column-to-sort-value
 * mapping in the list; `onToggle` receives nothing, the list decides the next sort.
 */
export function SortHead({
  label,
  dir,
  onToggle,
  align = "start",
}: {
  label: string;
  dir: SortDir;
  onToggle: () => void;
  align?: "start" | "end";
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded px-2 text-meta font-medium transition-colors duration-150 ease-road hover:bg-surface hover:text-ink active:translate-y-px",
        align === "end" ? "-mr-2" : "-ml-2",
        dir ? "text-ink" : "text-ink-3",
      )}
    >
      {label}
      <span aria-hidden="true" className="inline-flex size-4 items-center justify-center">
        {dir === "asc" ? (
          <ArrowUp size={14} weight="bold" className="text-paint-ink" />
        ) : dir === "desc" ? (
          <ArrowDown size={14} weight="bold" className="text-paint-ink" />
        ) : (
          <ArrowsDownUp size={14} weight="bold" className="opacity-60" />
        )}
      </span>
      <span className="sr-only">
        {dir ? `, sorted ${dir === "asc" ? "ascending" : "descending"}. Activate to reverse.` : ". Activate to sort."}
      </span>
    </button>
  );
}
