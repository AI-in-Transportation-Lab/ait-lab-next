import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { Card, CardFooter, CardLink, stretchedRowLinkClass } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/section";
import { TextLink } from "@/components/ui/text-link";
import { KIND } from "@/components/news/timeline-view";
import { getNews, getNewsArticles, type NewsItem, type NewsKind } from "@/lib/data/news";

/** First paragraph of the article, plain text, cut at a word boundary. */
function excerpt(item: NewsItem, max = 240): string {
  const first = (item.bodyMarkdown ?? "").split(/\n\s*\n/).find((p) => /^[A-Za-z0-9]/.test(p.trim())) ?? "";
  const text = first
    .replace(/\*\*|\*|_|`/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max).replace(/\s+\S*$/, "");
  return `${cut}...`;
}

const KIND_ORDER: NewsKind[] = ["paper", "funding", "student", "lab"];

/** One recent item as a card: type (and venue) on top, the heading, one detail line, then the date. */
function RecentCard({ n }: { n: NewsItem }) {
  const { label, Icon } = KIND[n.kind];
  const { heading, venue, facts } = n.parts;
  const budget = facts.find((f) => /budget/i.test(f.label));
  const detail = venue ?? (budget ? `${budget.label} ${budget.value}` : undefined);
  return (
    <Card as="li" interactive={Boolean(n.link)}>
      <p className="flex items-center gap-2 text-small text-ink-3">
        <Icon size={16} aria-hidden="true" className="shrink-0 text-ink-2" />
        {label}
      </p>
      <h4 className="mt-3 clamp-4 text-[1.0625rem] font-semibold leading-snug text-ink [text-wrap:pretty]">
        {n.link ? <CardLink href={n.link}>{heading}</CardLink> : heading}
      </h4>
      {detail ? <p className="mt-2 clamp-fit-2 text-small font-medium text-ink-2">{detail}</p> : null}
      <CardFooter className="justify-between">
        <time dateTime={n.date} className="meta">
          {n.dateLabel}
        </time>
        {n.link ? (
          <ArrowUpRight size={18} weight="bold" aria-hidden="true" className="text-ink-3 transition-colors duration-150 ease-road group-hover:text-paint-ink" />
        ) : null}
      </CardFooter>
    </Card>
  );
}

/** Section 4. The latest article as a media-led lead, then five recent items on one column template. */
export function NewsSection() {
  const lead = getNewsArticles()[0];
  // The newest paper, funding award, student achievement and lab milestone, so one busy week does not fill the row.
  const rest = getNews().filter((n) => n.slug !== lead?.slug);
  const recent = KIND_ORDER.map((k) => rest.find((n) => n.kind === k)).filter((n): n is NewsItem => Boolean(n));
  // The first gallery photo is the group photo in the People section, so use the next one.
  const leadImage = lead?.gallery[1] ?? lead?.gallery[0];
  return (
    <Section spacing="home" rule labelledBy="news-title">
      <Container>
        <Reveal>
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <h2 id="news-title" className="type-h2 text-ink">
              Latest from the lab
            </h2>
            <TextLink href="/news" className="text-body">
              All news
            </TextLink>
          </div>
        </Reveal>
        {lead ? (
          <Reveal className="mt-12">
            <article aria-labelledby="news-lead" className="group/lead relative grid gap-x-12 gap-y-6 lg:grid-cols-12 lg:items-end">
              {leadImage ? (
                <div className="relative aspect-[16/10] overflow-hidden rounded border border-line bg-surface lg:col-span-7">
                  <Image
                    src={leadImage.src}
                    alt="A lab member presenting a paper to a session room at the TRB Annual Meeting 2026"
                    fill
                    sizes="(min-width: 1440px) 800px, (min-width: 1024px) 55vw, 100vw"
                    className="object-cover transition-transform duration-500 ease-road group-hover/lead:scale-[1.03] motion-reduce:transition-none"
                  />
                </div>
              ) : null}
              <div className={leadImage ? "lg:col-span-5" : "lg:col-span-12"}>
                <time dateTime={lead.date} className="meta">
                  {lead.dateLabel}
                </time>
                <h3 id="news-lead" className="type-h2-md mt-3 text-ink">
                  <Link
                    href={`/news/${lead.slug}`}
                    className={stretchedRowLinkClass}
                  >
                    {lead.headline ?? lead.description}
                  </Link>
                </h3>
                <p className="clamp-fit-3 mt-4 text-body text-ink-2">{excerpt(lead)}</p>
                <p className="mt-5 inline-flex items-center gap-2 text-small font-semibold text-ink">
                  Read the article
                  <ArrowRight size={16} weight="bold" aria-hidden="true" className="transition-transform duration-150 ease-road group-hover/lead:translate-x-0.5" />
                </p>
              </div>
            </article>
          </Reveal>
        ) : null}
        <Reveal className="mt-16">
          <h3 className="type-h3 border-b-2 border-line-strong pb-3 text-ink">Recent items</h3>
          <ul className="mt-6 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-4">
            {recent.map((n) => (
              <RecentCard key={n.slug} n={n} />
            ))}
          </ul>
        </Reveal>
      </Container>
    </Section>
  );
}
