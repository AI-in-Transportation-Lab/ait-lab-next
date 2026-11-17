import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Card, CardFooter, CardLink, CardMedia } from "@/components/ui/card";
import type { NewsItem } from "@/lib/data/news";
import { altOrFallback, excerptOf, firstImageOf } from "./excerpt";

export function coverOf(item: NewsItem) {
  const md = firstImageOf(item.bodyMarkdown);
  const src = item.gallery[0]?.src ?? md?.src;
  if (!src) return undefined;
  const fromGallery = item.gallery[0];
  return {
    src,
    width: fromGallery?.width,
    height: fromGallery?.height,
    fromBody: !fromGallery,
    alt: fromGallery
      ? `Photo from the AIT Lab at the TRB Annual Meeting 2026`
      : altOrFallback(md?.alt, `Photo for the news article: ${item.headline ?? item.description}`),
  };
}

/** The full articles as a large lead pair: image, display headline, date, excerpt. */
export function FeaturedArticles({ items }: { items: NewsItem[] }) {
  return (
    <ul className="grid gap-5 lg:grid-cols-2">
      {items.map((item, i) => {
        const img = coverOf(item);
        const headline = item.headline ?? item.description;
        return (
          <Card
            as="li"
            key={item.slug}
            interactive
            media={
              <CardMedia
                src={img?.src}
                width={img?.width ?? 1200}
                height={img?.height ?? 1600}
                alt={img?.alt}
                aspect="16/10"
                sizes="(min-width: 1440px) 700px, (min-width: 1024px) 48vw, 100vw"
                priority={i === 0}
                className="[&_img]:object-[50%_30%]"
              />
            }
            className="[&>div:last-child]:p-5 sm:[&>div:last-child]:p-8"
          >
            <p className="meta">
              <time dateTime={item.date}>{item.dateLabel}</time>
            </p>
            <h3 className="mt-3 type-h2-md text-ink [overflow-wrap:anywhere]">
              <CardLink href={`/news/${item.slug}`}>
                <span className="underline decoration-transparent decoration-[3px] underline-offset-[6px] transition-[text-decoration-color] duration-150 ease-road group-hover:decoration-paint-ink group-focus-within:decoration-paint-ink">
                  {headline}
                </span>
              </CardLink>
            </h3>
            <p className="mt-4 max-w-[62ch] text-body text-ink-2 clamp-4">{excerptOf(item.bodyMarkdown, 320)}</p>
            <CardFooter className="pt-6">
              <span className="inline-flex items-center gap-2 text-small font-semibold text-ink">
                Read the full article
                <ArrowRight size={18} weight="bold" aria-hidden="true" className="transition-transform duration-150 ease-road group-hover:translate-x-0.5" />
              </span>
            </CardFooter>
          </Card>
        );
      })}
    </ul>
  );
}

/** Older full articles as compact date and headline rows. Renders nothing until there are more than the lead pair. */
export function EarlierArticles({ items }: { items: NewsItem[] }) {
  if (items.length === 0) return null;
  return (
    <div className="mt-14">
      <h3 id="earlier-articles-h3" className="type-h3 text-ink">
        Earlier articles
      </h3>
      <ul aria-labelledby="earlier-articles-h3" className="mt-5 border-t-2 border-line-strong">
        {items.map((item) => (
          <li key={item.slug} className="group relative grid gap-x-8 gap-y-1 border-b border-line px-0 py-4 transition-colors duration-150 ease-road hover:bg-surface md:grid-cols-[10rem_minmax(0,1fr)_auto] md:items-baseline md:px-3">
            <time dateTime={item.date} className="meta whitespace-nowrap">
              {item.dateLabel}
            </time>
            <CardLink href={`/news/${item.slug}`} className="min-w-0 text-body font-semibold text-ink [overflow-wrap:anywhere]">
              <span className="underline decoration-transparent decoration-2 underline-offset-4 transition-[text-decoration-color] duration-150 ease-road group-hover:decoration-paint-ink">
                {item.headline ?? item.description}
              </span>
            </CardLink>
            <ArrowRight size={18} weight="bold" aria-hidden="true" className="max-md:hidden transition-transform duration-150 ease-road group-hover:translate-x-0.5" />
          </li>
        ))}
      </ul>
    </div>
  );
}
