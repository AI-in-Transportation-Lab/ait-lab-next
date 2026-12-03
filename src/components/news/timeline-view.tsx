import type { ComponentType } from "react";
import { Coins, FileText, Flag, Trophy } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { TextLink } from "@/components/ui/text-link";
import type { NewsItem, NewsKind } from "@/lib/data/news";

export type TimelineEntry = Pick<
  NewsItem,
  "slug" | "title" | "description" | "date" | "dateLabel" | "year" | "link" | "hasArticle" | "category" | "kind" | "parts"
>;

export const KIND: Record<NewsKind, { label: string; Icon: ComponentType<{ size?: number; "aria-hidden"?: "true"; className?: string }> }> = {
  paper: { label: "Paper", Icon: FileText },
  funding: { label: "New funding", Icon: Coins },
  student: { label: "Student achievement", Icon: Trophy },
  lab: { label: "Lab milestone", Icon: Flag },
};

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** Link text that says where the link goes. */
function linkLabel(url: string) {
  const host = hostOf(url);
  if (host === "doi.org" && url.includes("arxiv")) return "Read the preprint";
  if (host === "doi.org" || host === "dl.acm.org") return "Read the paper";
  if (host === "arxiv.org") return "Read the preprint";
  if (host === "trid.trb.org") return "Project record on TRID";
  if (host === "scholar.google.com") return "Google Scholar profile";
  return host ? `Open the linked page on ${host}` : "Open the linked page";
}

const linkClass = "inline-flex min-h-11 items-center text-small font-medium";

/**
 * One dated item. The type and, for papers, the venue sit on a quiet line above; the paper title, project or
 * achievement is the heading; authors or the funding details follow in smaller text, then the links.
 */
function Entry({ item }: { item: TimelineEntry }) {
  const { label, Icon } = KIND[item.kind];
  const { heading, venue, authors, facts } = item.parts;
  return (
    <li className="grid gap-x-8 gap-y-2 border-b border-line px-0 py-6 transition-colors duration-150 ease-road hover:bg-raised md:grid-cols-[7.5rem_minmax(0,1fr)] md:px-3">
      {/* The year is the group heading, so the row shows month and day only. */}
      <time dateTime={item.date} className="meta whitespace-nowrap md:pt-0.5">
        {item.dateLabel.replace(/,\s*\d{4}$/, "")}
      </time>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-ink-3">
          <Icon size={16} aria-hidden="true" className="shrink-0 text-ink-2" />
          <span>{label}</span>
          {venue ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-ink-2 [overflow-wrap:anywhere]">{venue}</span>
            </>
          ) : null}
        </p>
        <h3 className="mt-2 max-w-[72ch] text-[1.0625rem] font-semibold leading-snug text-ink [overflow-wrap:anywhere] [text-wrap:pretty] sm:text-[1.125rem]">
          {heading}
        </h3>
        {authors ? <p className="mt-2 max-w-[72ch] text-small text-ink-2 [text-wrap:pretty]">{authors}</p> : null}
        {facts.length ? (
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-small">
            {facts.map((f) => (
              <div key={f.label} className="flex min-w-0 gap-1.5">
                <dt className="shrink-0 text-ink-3">{f.label}</dt>
                <dd className={/budget/i.test(f.label) ? "font-mono font-medium tabular text-ink" : "min-w-0 text-ink-2 [overflow-wrap:anywhere]"}>
                  {f.value}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        {item.hasArticle || item.link ? (
          <div className="mt-1 flex flex-wrap gap-x-6">
            {item.hasArticle ? (
              <TextLink href={`/news/${item.slug}`} className={linkClass}>
                Read the full article
              </TextLink>
            ) : null}
            {item.link ? (
              <TextLink href={item.link} className={linkClass}>
                {linkLabel(item.link)}
              </TextLink>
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
