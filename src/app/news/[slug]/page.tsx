import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Centerline } from "@/components/ui/centerline";
import { Container } from "@/components/ui/container";
import { Figure } from "@/components/ui/figure";
import { JsonLd } from "@/components/ui/json-ld";
import { Section } from "@/components/ui/section";
import { ArticleBody } from "@/components/news/article-body";
import { excerptOf } from "@/components/news/excerpt";
import { coverOf } from "@/components/news/featured-articles";
import { PhotoGallery } from "@/components/news/photo-gallery";
import { publicFileSize } from "@/components/theses/file-size";
import { getImageSize } from "@/lib/data/images";
import { getNewsItem, getNewsSlugs } from "@/lib/data/news";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbList, newsArticle } from "@/lib/seo/jsonld";
import { cn } from "@/lib/cn";

export function generateStaticParams() {
  return getNewsSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/news/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const item = getNewsItem(slug);
  if (!item?.hasArticle) notFound();
  return buildMetadata({
    title: item.headline ?? item.description,
    description: excerptOf(item.bodyMarkdown, 200) || item.description,
    path: `/news/${item.slug}`,
    type: "article",
    publishedTime: item.date,
  });
}

/** The slug is checked before anything renders, so an unknown slug returns a real 404 status. */
export default async function NewsArticlePage({ params }: PageProps<"/news/[slug]">) {
  const { slug } = await params;
  const found = getNewsItem(slug);
  if (!found?.hasArticle) notFound();
  return <Article params={params} />;
}


async function Article({ params }: Pick<PageProps<"/news/[slug]">, "params">) {
  const { slug } = await params;
  const item = getNewsItem(slug);
  if (!item?.hasArticle || !item.bodyMarkdown) notFound();

  const headline = item.headline ?? item.description;
  const path = `/news/${item.slug}`;
  const cover = coverOf(item);
  const coverSize = cover ? (cover.width && cover.height ? { width: cover.width, height: cover.height } : getImageSize(cover.src)) : undefined;
  const portrait = Boolean(coverSize && coverSize.height > coverSize.width);
  const crumbs = [
    { name: "News", path: "/news" },
    { name: headline, path },
  ];
  const photos = item.gallery.flatMap((g, i) =>
    g.width && g.height
      ? [
          {
            src: g.src,
            width: g.width,
            height: g.height,
            alt: `Photo ${i + 1} of ${item.gallery.length} from the AIT Lab at the TRB Annual Meeting 2026`,
          },
        ]
      : [],
  );
  const titleClass = headline.length > 70 ? "type-h1-md" : "type-h1";
  const hero =
    cover && coverSize ? (
      <Figure
        src={cover.src}
        width={coverSize.width}
        height={coverSize.height}
        alt={cover.alt}
        priority
        sizes={portrait ? "(min-width: 1024px) 480px, 100vw" : "(min-width: 1440px) 1376px, 100vw"}
        className={cn("overflow-hidden rounded", portrait ? "aspect-[4/5] w-full max-w-[28rem] lg:max-w-none" : "aspect-[16/9] w-full")}
        imageClassName="h-full! w-full object-cover object-[50%_30%]"
      />
    ) : null;

  return (
    <>
      <JsonLd
        data={[
          breadcrumbList(crumbs),
          newsArticle({
            headline,
            path,
            description: excerptOf(item.bodyMarkdown, 200) || item.description,
            datePublished: item.date,
            image: cover?.src,
          }),
        ]}
      />
      <header className="pt-12 md:pt-20">
        <Container>
          <Breadcrumbs items={crumbs} className="mb-8" />
          <div className={cn("grid gap-x-12 gap-y-10 pb-10 md:pb-14", portrait && "lg:grid-cols-12 lg:items-end")}>
            <div className={cn("min-w-0", portrait && "lg:col-span-7")}>
              <p className="meta text-ink-2">
                <time dateTime={item.date}>{item.dateLabel}</time>
                <span aria-hidden="true"> / </span>
                {item.title}
              </p>
              <h1 className={cn("mt-4 text-ink [overflow-wrap:anywhere]", titleClass, !portrait && "max-w-[24ch]")}>{headline}</h1>
            </div>
            {hero ? <div className={cn(portrait && "lg:col-span-5 lg:row-start-1 lg:col-start-8")}>{hero}</div> : null}
          </div>
          <Centerline />
        </Container>
      </header>

      <Section spacing="page">
        <Container>
          <div className="mx-auto max-w-[72ch]">
            <ArticleBody
              markdown={item.bodyMarkdown}
              headline={headline}
              skipSrc={cover?.fromBody ? cover.src : undefined}
            />
          </div>
        </Container>
      </Section>

      {item.attachments.length ? (
        <Section spacing="none" className="pb-14" labelledBy="article-files-h2">
          <Container>
            <div className="mx-auto max-w-[72ch]">
              <h2 id="article-files-h2" className="mb-4 type-h3 text-ink">
                Documents
              </h2>
              <div className="flex flex-wrap gap-3">
                {item.attachments.map((a) => {
                  const size = publicFileSize(a.url);
                  const ext = a.url.split(".").pop()?.toUpperCase();
                  return (
                    <Button
                      key={a.url}
                      href={a.url}
                      variant="secondary"
                      iconStart={<DownloadSimple size={18} weight="bold" aria-hidden="true" />}
                    >
                      {a.label} ({ext}
                      {size ? `, ${size}` : ""})
                    </Button>
                  );
                })}
              </div>
            </div>
          </Container>
        </Section>
      ) : null}

      {photos.length ? (
        <Section spacing="page" tone="surface" labelledBy="article-photos-h2">
          <Container>
            <div className="mb-8 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h2 id="article-photos-h2" className="type-h2 text-ink">
                Photos
              </h2>
              <p className="meta">{photos.length} photos</p>
            </div>
            <PhotoGallery photos={photos} labelledBy="article-photos-h2" />
          </Container>
        </Section>
      ) : null}
    </>
  );
}
