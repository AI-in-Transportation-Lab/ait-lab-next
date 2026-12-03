import { career, type CareerEntry } from "@/components/about/career";

function years(e: CareerEntry) {
  if (e.to === null) return `Since ${e.from}`;
  if (e.to === undefined || e.to === e.from) return String(e.from);
  return `${e.from} to ${e.to}`;
}

/** Dated rows in the news timeline's column template: mono years on the left, role or award and place on the right. */
export function CareerTimeline() {
  return (
    <ol className="border-t-2 border-line-strong">
      {career.map((e) => {
        const current = e.to === null;
        return (
          <li
            key={`${e.from}-${e.title}`}
            className="grid gap-x-8 gap-y-1 border-b border-line py-4 md:grid-cols-[7.5rem_minmax(0,1fr)] md:px-3"
          >
            <p className={current ? "font-mono text-meta tabular text-paint-ink md:pt-1" : "meta md:pt-1"}>{years(e)}</p>
            <div className="min-w-0">
              <p className="text-body font-semibold text-ink [overflow-wrap:anywhere]">{e.title}</p>
              <p className="mt-0.5 text-small text-ink-2 [overflow-wrap:anywhere]">{e.place}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
