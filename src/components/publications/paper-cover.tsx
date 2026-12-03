import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { TYPE_LABEL, type PublicationRow } from "./filters";

type CoverPaper = Pick<PublicationRow, "title" | "authors" | "venue" | "year" | "type" | "abstract" | "doi" | "areas">;

/** Research area to stage tone (the `--stage-*` family the tools page uses), so papers on one theme share a colour. */
const AREA_TONE: Record<string, number> = {
  "crash-prediction": 3,
  "vulnerable-road-users": 0,
  "speed-management": 1,
  "roadway-design": 5,
  "pavement-markings": 1,
  "traffic-data": 4,
  "rail-crossings": 3,
  "automated-vehicles": 2,
  "text-mining-ai": 2,
};

/**
 * The top of a paper's first page, typeset from the paper's own data: venue and year over a yellow rule, the
 * title, the authors, then the start of the real abstract in two columns (from OpenAlex). Nothing is made up:
 * a paper without an abstract shows its DOI instead of filler lines. The sheet is paper white in both themes, sits
 * on a muted stage tone picked by research area (the tools page does the same behind its laptops), and is cut off
 * by the frame, like a page peeking out of a folder. `badge` is pinned to the top-left corner of the stage. Sizes are in container units, so the same page
 * reads the same in a small grid card and a wide featured card. The sheet is decorative (aria-hidden): the card
 * says it all in text. No hooks, so it renders on the server and in the client grid.
 */
export function PaperCover({ paper, badge, className }: { paper: CoverPaper; badge?: ReactNode; className?: string }) {
  const tone = paper.areas[0] !== undefined ? (AREA_TONE[paper.areas[0]] ?? 5) : 5;
  const names = paper.authors.split(", ");
  const authors = names.slice(0, 4).join(", ") + (names.length > 4 ? ", et al." : "");
  return (
    <div
      className={cn("@container relative aspect-[16/10] w-full shrink-0 overflow-hidden border-b border-line", className)}
      style={{ backgroundColor: `var(--stage-${tone})` } as CSSProperties}
    >
      {badge ? <div className="absolute left-[3cqw] top-[3cqw] z-10">{badge}</div> : null}
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-x-[10%] top-[18%] -bottom-[30%] rounded-[2px] border border-line px-[5.5cqw] pt-[4.5cqw]",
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
