import type { TrbamDay, TrbamPaper } from "@/lib/data/trbam";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PosterActions } from "./poster-viewer";

const HOME = "Texas State University";

function sessionNumber(sessionType: string) {
  return /\(([^)]+)\)/.exec(sessionType)?.[1];
}

function Authors({ paper }: { paper: TrbamPaper }) {
  return (
    <p className="mt-2 max-w-[68ch] text-small text-ink-2 [overflow-wrap:anywhere]">
      <span className="sr-only">Authors: </span>
      {paper.authors.map((a, i) => (
        <span key={`${a.name}-${i}`}>
          {i > 0 ? ", " : ""}
          {a.name}
          {a.affiliation && a.affiliation !== HOME && a.affiliation !== "No Organization" ? (
            <span className="text-ink-3"> ({a.affiliation})</span>
          ) : null}
        </span>
      ))}
    </p>
  );
}

/** One column template for the board header and every row, so times, types and locations line up. */
const cols = "lg:grid lg:grid-cols-[9.5rem_9rem_11rem_minmax(0,1fr)] lg:gap-x-8";

const KIND_LABEL: Record<TrbamPaper["sessionKind"], string> = {
  poster: "Poster",
  lectern: "Lectern",
  meeting: "Committee",
};

/** "3 papers", "1 paper", "2 papers and 1 talk". */
export function countLabel(papers: TrbamPaper[]) {
  const talks = papers.filter((p) => p.sessionKind === "meeting").length;
  const n = papers.length - talks;
  const parts = [];
  if (n) parts.push(`${n} ${n === 1 ? "paper" : "papers"}`);
  if (talks) parts.push(`${talks} ${talks === 1 ? "talk" : "talks"}`);
  return parts.join(" and ");
}

function Paper({ paper }: { paper: TrbamPaper }) {
  const session = sessionNumber(paper.sessionType);
  return (
    <li
      className={`${cols} border-b border-line px-4 py-5 transition-colors duration-150 ease-road hover:bg-raised sm:px-6 lg:items-start`}
    >
      <div className="flex items-baseline gap-3 lg:block">
        <p className="whitespace-nowrap font-mono text-[1.75rem] font-medium leading-none tabular text-ink sm:text-[2rem] lg:text-[1.625rem]">{paper.start}</p>
        <p className="meta lg:mt-2">
          to {paper.end}
        </p>
      </div>
      <p className="mt-3 font-mono text-small text-ink-2 lg:mt-1.5">
        <span className="font-medium text-ink">{KIND_LABEL[paper.sessionKind]}</span>
        {session ? <span className="block text-ink-3">{session}</span> : null}
      </p>
      <p className="mt-1 font-mono text-small text-ink-2 lg:mt-1.5">{paper.location}</p>
      <div className="mt-3 min-w-0 lg:mt-0">
        <h3 className="max-w-[60ch] type-card text-ink [overflow-wrap:anywhere]">{paper.title}</h3>
        <Authors paper={paper} />
        {paper.sessionKind === "meeting" ? (
          <p className="mt-2 max-w-[68ch] text-small text-ink-2">{paper.note}</p>
        ) : (
          <p className="meta mt-2">Paper {paper.id}</p>
        )}
        {paper.poster ? <PosterActions poster={paper.poster} title={paper.title} id={paper.id} /> : null}
      </div>
    </li>
  );
}

const head = "font-mono text-meta text-ink-3";

/** Day by day departures board. No hooks: rendered on the server as the fallback and by the filtered client list. */
/** `clearHref` is the page path without filters, for the empty state. */
export function ScheduleView({ days, clearHref }: { days: TrbamDay[]; clearHref: string }) {
  const shown = days.filter((d) => d.papers.length > 0);
  if (shown.length === 0) {
    return (
      <EmptyState
        title="No papers match these filters"
        description="Clear a filter or shorten the search to see more."
        action={
          <Button href={clearHref} variant="secondary">
            Clear filters
          </Button>
        }
      />
    );
  }
  return (
    <div className="flex flex-col gap-16">
      {shown.map((d) => (
        <section key={d.date} aria-labelledby={`day-${d.date}`}>
          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 pb-5">
            <h2 id={`day-${d.date}`} className="type-h2 text-ink">
              {d.label}
            </h2>
            <p className="meta">{countLabel(d.papers)}</p>
          </div>
          <div className="overflow-hidden rounded border border-line bg-surface">
            <div aria-hidden="true" className={`${cols} hidden border-b-2 border-line-strong px-6 py-3 lg:grid`}>
              <p className={head}>Time</p>
              <p className={head}>Session</p>
              <p className={head}>Location</p>
              <p className={head}>Paper and authors</p>
            </div>
            <ol className="[&>li:last-child]:border-b-0">
              {d.papers.map((p) => (
                <Paper key={p.id} paper={p} />
              ))}
            </ol>
          </div>
        </section>
      ))}
    </div>
  );
}

const shortDay = (d: TrbamDay) => d.label.replace(/^(\w{3})\w*,\s*(\w{3})\w*/, "$1, $2");

/** Filter bar props shared by the client list and the server fallback, so nothing shifts. */
export function scheduleFilters(days: TrbamDay[]) {
  return {
    search: { key: "q", label: "Search by author, title or paper number", placeholder: "Author, title or paper number" },
    groups: [
      {
        key: "day",
        label: "Day",
        allLabel: "All days",
        segmented: true,
        options: days.map((d) => ({ value: d.date, label: shortDay(d), count: d.papers.length })),
      },
    ],
  };
}
