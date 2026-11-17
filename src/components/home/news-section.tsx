import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/section";
import { TextLink } from "@/components/ui/text-link";
import { getNews, getNewsArticles, type NewsItem } from "@/lib/data/news";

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

const ROW = "grid items-baseline gap-x-6 gap-y-1 py-5 sm:grid-cols-[9rem_minmax(0,1fr)] lg:grid-cols-[9rem_14rem_minmax(0,1fr)_1.5rem]";

/** Section 7. The latest article as a media-led lead, then five recent items on one column template. */
export function NewsSection() {
  const lead = getNewsArticles()[0];
  const recent = getNews()
    .filter((n) => n.slug !== lead?.slug)
    .slice(0, 5);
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
                    className="after:absolute after:inset-0 focus-visible:shadow-none focus-visible:outline-none focus-visible:after:shadow-[0_0_0_2px_var(--paint)] focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ink"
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
          <ul>
            {recent.map((n) => {
              const inner = (
                <>
                  <time dateTime={n.date} className="meta">
                    {n.dateLabel}
                  </time>
                  <span className="meta hidden lg:block">{n.title}</span>
                  <span className="clamp-fit-3 min-w-0 text-body text-ink sm:col-start-2 lg:col-start-3">{n.description}</span>
                  {n.link ? (
                    <ArrowUpRight size={20} weight="bold" aria-hidden="true" className="hidden text-ink-3 transition-colors duration-150 ease-road group-hover/item:text-paint-ink lg:block" />
                  ) : null}
                </>
              );
              return (
                <li key={n.slug} className="border-b border-line">
                  {n.link ? (
                    <a
                      href={n.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`group/item block rounded transition-colors duration-150 ease-road hover:bg-surface ${ROW} lg:-mx-3 lg:px-3`}
                    >
                      {inner}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  ) : (
                    <div className={ROW}>{inner}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Reveal>
      </Container>
    </Section>
  );
}
