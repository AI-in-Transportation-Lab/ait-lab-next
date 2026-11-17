import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { NewsItem } from "@/lib/data/news";

export type TimelineEntry = Pick<
  NewsItem,
  "slug" | "title" | "description" | "date" | "dateLabel" | "year" | "link" | "hasArticle" | "category"
>;

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

const linkClass =
  "inline-flex min-h-11 items-center gap-1 text-small font-semibold text-ink underline decoration-paint-ink/60 decoration-2 underline-offset-4 " +
  "transition-[text-decoration-color] duration-150 ease-road hover:decoration-paint-ink hover:[text-decoration-style:dashed]";

/** One dated row: mono date, item type, description, then the links. Columns are fixed so rows align. */
function Entry({ item }: { item: TimelineEntry }) {
  return (
    <li className="grid gap-x-8 gap-y-1 border-b border-line px-0 py-5 transition-colors duration-150 ease-road hover:bg-surface md:grid-cols-[7.5rem_minmax(0,1fr)] md:px-3">
      <time dateTime={item.date} className="meta md:pt-1">
        {item.dateLabel}
      </time>
      <div className="min-w-0">
        <p className="text-body font-semibold text-ink">{item.title}</p>
        <p className="mt-1 max-w-[68ch] text-body text-ink-2 [overflow-wrap:anywhere]">{item.description}</p>
        {item.hasArticle || item.link ? (
          <div className="mt-1 flex flex-wrap gap-x-6">
            {item.hasArticle ? (
              <Link href={`/news/${item.slug}`} className={linkClass}>
                Read the full article
              </Link>
            ) : null}
            {item.link ? (
              <a href={item.link} target="_blank" rel="noopener noreferrer" className={linkClass}>
                Open the linked page{hostOf(item.link) ? ` on ${hostOf(item.link)}` : ""}
                <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}

/**
 * The grouped timeline: a sticky year in big display type on the left rail at desktop, items on the right.
 * No hooks, so the page renders it on the server as the Suspense fallback and the client list renders the same markup.
 */
export function TimelineView({ items }: { items: TimelineEntry[] }) {
  if (items.length === 0) {
    return (
      <EmptyState
        title="No news items match these filters"
        description="Choose another category, change the search or clear everything to see every item."
        action={
          <Button href="/news" variant="secondary">
            Clear filters
          </Button>
        }
      />
    );
  }
  const years: { year: number; items: TimelineEntry[] }[] = [];
  for (const it of items) {
    const last = years[years.length - 1];
    if (last && last.year === it.year) last.items.push(it);
    else years.push({ year: it.year, items: [it] });
  }
  return (
    <div>
      {years.map((g) => (
        <section
          key={g.year}
          aria-labelledby={`news-year-${g.year}`}
          className="border-t-2 border-line-strong pb-14 pt-4 [--yr:2.75rem] lg:grid lg:grid-cols-[calc(var(--yr)*2.2)_minmax(0,1fr)] lg:gap-x-10 lg:[--yr:clamp(3.5rem,1.6rem+4.4vw,6rem)]"
        >
          <div className="max-lg:contents">
            <div className="sticky top-[65px] z-[1] md:top-[10.5rem] flex items-baseline gap-4 bg-surface py-2 lg:block lg:bg-transparent lg:py-0 lg:pt-2">
              <h2 id={`news-year-${g.year}`} className="type-stat whitespace-nowrap text-ink" style={{ fontSize: "var(--yr)" }}>
                {g.year}
              </h2>
              <p className="meta whitespace-nowrap lg:mt-2">
                {g.items.length} {g.items.length === 1 ? "item" : "items"}
              </p>
            </div>
          </div>
          <ol className="mt-2 border-t border-line lg:mt-0 lg:border-t-0">
            {g.items.map((it) => (
              <Entry key={it.slug} item={it} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
