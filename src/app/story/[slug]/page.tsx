import "katex/dist/katex.min.css";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, CaretDown, FileText, GithubLogo, Globe, Play, Star } from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Figure } from "@/components/ui/figure";
import { JsonLd } from "@/components/ui/json-ld";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Centerline } from "@/components/ui/centerline";
import { Prose } from "@/components/ui/prose";
import { Section } from "@/components/ui/section";
import { TextLink, textLinkClass } from "@/components/ui/text-link";
import { CitationBox } from "@/components/story/citation-box";
import { StoryMdx } from "@/components/story/story-mdx";
import { storyImageAlt } from "@/components/story/story-list-item";
import { abstractDescription, apaCitation, authorsWithAffiliations, storyDoi, storyToc } from "@/components/story/story-utils";
import { getStories, getStory, getStorySlugs } from "@/lib/data/stories";
import { breadcrumbList, scholarlyArticle } from "@/lib/seo/jsonld";
import { buildMetadata } from "@/lib/seo/metadata";
import { NewTabNote } from "@/components/ui/new-tab-note";


export function generateStaticParams() {
  return getStorySlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/story/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const story = getStory(slug);
  if (!story) notFound();
  return buildMetadata({
    title: story.title,
    description: abstractDescription(story.abstract),
    path: `/story/${story.slug}`,
    type: "article",
    publishedTime: story.publication_date ?? String(story.year),
    authors: story.authors.map((a) => a.name),
  });
}

const ICONS: Record<string, ReactNode> = {
  file: <FileText size={18} aria-hidden="true" />,
  globe: <Globe size={18} aria-hidden="true" />,
  play: <Play size={18} aria-hidden="true" />,
  github: <GithubLogo size={18} aria-hidden="true" />,
  star: <Star size={18} aria-hidden="true" />,
  book: <BookOpen size={18} aria-hidden="true" />,
};


function TocList({ items }: { items: { id: string; label: string }[] }) {
  return (
    <ol className="m-0 list-none p-0">
      {items.map((t) => (
        <li key={t.id}>
          <a
            href={`#${t.id}`}
            className="-ml-px flex min-h-11 items-center border-l-2 border-line py-1.5 pl-4 text-small text-ink-2 transition-colors duration-150 ease-road hover:border-paint hover:text-ink active:translate-y-px"
          >
            {t.label}
          </a>
        </li>
      ))}
    </ol>
  );
}

function NeighborCard({ story, dir }: { story: { slug: string; title: string; year: number }; dir: "prev" | "next" }) {
  const Icon = dir === "prev" ? ArrowLeft : ArrowRight;
  return (
    <Link
      href={`/story/${story.slug}`}
      className={`group flex min-h-40 flex-col justify-between gap-6 rounded border border-line bg-surface p-6 transition-colors duration-150 ease-road hover:border-line-strong hover:bg-raised sm:p-8 ${dir === "next" ? "sm:items-end sm:text-right" : ""}`}
    >
      <span className="inline-flex items-center gap-2 font-mono text-meta text-ink-3">
        {dir === "prev" ? <Icon size={18} weight="bold" aria-hidden="true" className="transition-transform duration-150 ease-road group-hover:-translate-x-0.5" /> : null}
        {dir === "prev" ? "Previous story" : "Next story"}, {story.year}
        {dir === "next" ? <Icon size={18} weight="bold" aria-hidden="true" className="transition-transform duration-150 ease-road group-hover:translate-x-0.5" /> : null}
      </span>
      <span className="type-card clamp-3 text-ink" title={story.title}>
        {story.title}
      </span>
    </Link>
  );
}

/** The slug is checked before anything renders, so an unknown slug returns a real 404 status. */
export default async function StoryPage({ params }: PageProps<"/story/[slug]">) {
  const { slug } = await params;
  const found = getStory(slug);
  if (!found) notFound();
  return <StoryContent params={params} />;
}

async function StoryContent({ params }: Pick<PageProps<"/story/[slug]">, "params">) {
  const { slug } = await params;
  const story = getStory(slug);
  if (!story) notFound();

  const path = `/story/${story.slug}`;
  const doi = storyDoi(story);
  const { authors, affiliations } = authorsWithAffiliations(story);
  const all = getStories();
  const index = all.findIndex((s) => s.slug === story.slug);
  const newer = index > 0 ? all[index - 1] : undefined;
  const older = index < all.length - 1 ? all[index + 1] : undefined;
  // Show the featured image above the text unless the body already shows the same file.
  const showFeatured = Boolean(story.featured_image && !story.source.includes(story.featured_image));
  const toc = [{ id: "abstract", label: "Abstract" }, ...storyToc(story.source), { id: "cite", label: "Cite this paper" }];

  return (
    <>
      <JsonLd
        data={[
          breadcrumbList([
            { name: "Paper stories", path: "/story" },
            { name: story.title, path },
          ]),
          scholarlyArticle({
            headline: story.title,
            path,
            description: abstractDescription(story.abstract),
            authors: story.authors.map((a) => a.name),
            datePublished: story.publication_date ?? String(story.year),
            image: story.featured_image,
          }),
        ]}
      />
      <header className="pt-12 md:pt-20">
        <Container>
          <Breadcrumbs
            items={[
              { name: "Paper stories", path: "/story" },
              { name: story.title, path },
            ]}
            className="mb-8"
          />
          <h1 className="type-h1-md max-w-[26ch] text-ink">{story.title}</h1>
          <div className="mt-8 grid gap-x-12 gap-y-6 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-7">
              <p className="text-body font-medium text-ink">
                {authors.map((a, i) => (
                  <span key={a.name}>
                    {a.profile ? (
                      <a href={a.profile} target="_blank" rel="noopener noreferrer" className={textLinkClass}>
                        {a.name}
                        <NewTabNote />
                      </a>
                    ) : (
                      a.name
                    )}
                    {a.mark ? <sup className="ml-0.5 font-mono text-meta text-ink-3">{a.mark}</sup> : null}
                    {i < authors.length - 1 ? ", " : ""}
                  </span>
                ))}
              </p>
              {affiliations.length ? (
                <ul className="mt-3 list-none p-0 text-small text-ink-2">
                  {affiliations.map((a, i) => (
                    <li key={a}>
                      {affiliations.length > 1 ? <sup className="mr-1 font-mono text-meta text-ink-3">{i + 1}</sup> : null}
                      {a}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <dl className="m-0 grid min-w-0 grid-cols-[auto_minmax(0,1fr)] content-start gap-x-6 gap-y-2 border-l-2 border-paint pl-5 text-small lg:col-span-5">
              {story.category ? (
                <>
                  <dt className="meta">Venue</dt>
                  <dd className="m-0 text-ink [overflow-wrap:anywhere]">{story.category}</dd>
                </>
              ) : null}
              <dt className="meta">Year</dt>
              <dd className="m-0 font-mono tabular text-ink">{story.year}</dd>
              {doi ? (
                <>
                  <dt className="meta">DOI</dt>
                  <dd className="m-0 text-ink [overflow-wrap:anywhere]">
                    <TextLink href={`https://doi.org/${doi}`}>{doi}</TextLink>
                  </dd>
                </>
              ) : null}
              {story.keywords.length ? (
                <>
                  <dt className="meta">Keywords</dt>
                  <dd className="m-0 text-ink-2">{story.keywords.join(", ")}</dd>
                </>
              ) : null}
            </dl>
          </div>
          {story.buttons.length ? (
            <div className="mt-8 flex flex-wrap gap-3">
              {story.buttons.map((b, i) => (
                <Button
                  key={b.url}
                  href={b.url}
                  variant={i === 0 ? "primary" : "secondary"}
                  iconStart={ICONS[b.icon] ?? <ArrowUpRight size={18} weight="bold" aria-hidden="true" />}
                >
                  {b.text}
                </Button>
              ))}
            </div>
          ) : null}
          <Centerline className="mt-10 md:mt-14" />
        </Container>
      </header>

      {showFeatured && story.featured_image ? (
        <Section spacing="none" className="pt-10 md:pt-14">
          <Container>
            <Figure
              src={story.featured_image}
              width={story.featuredImageSize?.width}
              height={story.featuredImageSize?.height}
              alt={storyImageAlt(story)}
              sizes="(min-width: 1440px) 1376px, 100vw"
              priority
              className="mx-auto max-w-[1100px]"
            />
          </Container>
        </Section>
      ) : null}

      <Section spacing="page">
        <Container>
          <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
            <aside aria-label="On this page" className="lg:row-start-1">
              <details className="rounded border border-line bg-surface lg:hidden">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-small font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  On this page
                  <CaretDown size={18} weight="bold" aria-hidden="true" />
                </summary>
                <nav aria-label="Story sections" className="border-t border-line px-4 py-2">
                  <TocList items={toc} />
                </nav>
              </details>
              <nav aria-label="Story sections" className="hidden lg:sticky lg:top-24 lg:block">
                <p className="type-card mb-3 text-ink">On this page</p>
                <div className="border-l-2 border-line">
                  <TocList items={toc} />
                </div>
              </nav>
            </aside>

            <div className="min-w-0">
              <Prose as="article" className="[&>h2:first-child]:mt-0 [&>h2:first-child]:border-t-0 [&>h2:first-child]:pt-0">
                <h2 id="abstract">Abstract</h2>
                <p>{story.abstract}</p>
                <StoryMdx source={story.source} />
              </Prose>
              <div className="mt-16 max-w-[68ch]">
                <CitationBox bibtex={story.bibtex} apa={apaCitation(story)} />
              </div>
            </div>
          </div>
        </Container>
      </Section>

      {newer || older ? (
        <Section spacing="page" tone="surface">
          <Container>
            <nav aria-label="More paper stories" className="grid gap-5 sm:grid-cols-2">
              {older ? <NeighborCard story={older} dir="prev" /> : <span className="hidden sm:block" />}
              {newer ? <NeighborCard story={newer} dir="next" /> : null}
            </nav>
          </Container>
        </Section>
      ) : null}
    </>
  );
}
