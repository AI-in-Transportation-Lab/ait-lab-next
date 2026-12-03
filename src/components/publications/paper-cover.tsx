import { cn } from "@/lib/cn";
import { TYPE_LABEL, type PublicationRow } from "./filters";

type CoverPaper = Pick<PublicationRow, "title" | "authors" | "venue" | "year" | "type" | "abstract" | "doi">;

/**
 * The top of a paper's first page, typeset from the paper's own data: venue and year over a yellow rule, the
 * title, the authors, then the start of the real abstract in two columns (from OpenAlex). Nothing is made up:
 * a paper without an abstract shows its DOI instead of filler lines. The sheet is paper white in both themes and
 * is cut off by the frame, like a page peeking out of a folder. Sizes are in container units, so the same page
 * reads the same in a small grid card and a wide featured card. Decorative (aria-hidden): the card says it all
 * in text. No hooks, so it renders on the server and in the client grid.
 */
export function PaperCover({ paper, className }: { paper: CoverPaper; className?: string }) {
  const names = paper.authors.split(", ");
  const authors = names.slice(0, 4).join(", ") + (names.length > 4 ? ", et al." : "");
  return (
    <div aria-hidden="true" className={cn("@container relative aspect-[16/9] w-full shrink-0 overflow-hidden border-b border-line bg-bg", className)}>
      <div
        className={cn(
          "absolute inset-x-[8%] top-[9%] -bottom-[30%] rounded-[2px] border border-line px-[5.5cqw] pt-[4.5cqw]",
          // Paper white: the white surface in light, the near-white ink in dark with dark text.
          "bg-raised text-ink dark:border-transparent dark:bg-ink dark:text-bg",
          "origin-top transition-transform duration-500 ease-road group-hover:scale-[1.03] motion-reduce:transition-none",
        )}
      >
        <div className="flex items-baseline justify-between gap-[3cqw] text-[2.3cqw] leading-tight">
          <span className="min-w-0 truncate font-medium opacity-75">{paper.venue || TYPE_LABEL[paper.type]}</span>
          {paper.year ? <span className="shrink-0 font-mono tabular opacity-75">{paper.year}</span> : null}
        </div>
        <div className="mt-[1.4cqw] h-[0.6cqw] bg-paint" />
        <p className="mt-[3cqw] line-clamp-3 font-display text-[5.4cqw] font-semibold leading-[1.04] [overflow-wrap:anywhere] [text-wrap:balance]">
          {paper.title}
        </p>
        {paper.authors ? <p className="mt-[1.8cqw] truncate text-[2.3cqw] opacity-75">{authors}</p> : null}
        {paper.abstract ? (
          <div className="mt-[3cqw] border-t border-current/15 pt-[2.2cqw]">
            <p className="text-[2.2cqw] font-bold leading-none">Abstract</p>
            <p className="mt-[1.4cqw] columns-2 gap-[3.5cqw] text-justify text-[1.9cqw] leading-[1.45] opacity-80 [hyphens:auto]">
              {paper.abstract}
            </p>
          </div>
        ) : paper.doi ? (
          <p className="mt-[3cqw] border-t border-current/15 pt-[2.2cqw] font-mono text-[2cqw] opacity-70 [overflow-wrap:anywhere]">
            doi.org/{paper.doi}
          </p>
        ) : null}
      </div>
    </div>
  );
}
