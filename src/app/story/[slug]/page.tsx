import "katex/dist/katex.min.css";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, CaretDown, FileText, GithubLogo, Globe, Play, Star } from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { JsonLd } from "@/components/ui/json-ld";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Centerline } from "@/components/ui/centerline";
import { Prose } from "@/components/ui/prose";
import { Section } from "@/components/ui/section";
import { TextLink } from "@/components/ui/text-link";
import { CitationBox } from "@/components/story/citation-box";
import { StoryMdx } from "@/components/story/story-mdx";
import { StoryGlance, StoryRoadAhead, StoryTakeaways, StoryTaxonomySection } from "@/components/story/story-explainer";
import { abstractDescription, apaCitation, cleanName, formatStoryDate, authorsWithAffiliations, storyDoi, storyToc } from "@/components/story/story-utils";
import { getStories, getStory, getStorySlugs, storyStatus } from "@/lib/data/stories";
import { breadcrumbList, scholarlyArticle } from "@/lib/seo/jsonld";
import { buildMetadata } from "@/lib/seo/metadata";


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

function TocList({ items }: { items: { id: string; label: string }[] }) {
  return (
    <ol className="m-0 list-none p-0">
      {items.map((t) => (
        <li key={t.id}>
          <a
            href={`#${t.id}`}
            className="-ml-0.5 flex min-h-11 items-center border-l-2 border-transparent py-1.5 pl-4 text-small text-ink-2 transition-colors duration-150 ease-road hover:border-paint hover:text-ink"
          >
            {t.label}
          </a>
        </li>
      ))}
    </ol>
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
  const status = storyStatus(story);
  const toc = [...storyToc(story.source), { id: "cite", label: "Cite this paper" }];
  const { authors, affiliations } = authorsWithAffiliations(story);
  const all = getStories();
  const index = all.findIndex((s) => s.slug === story.slug);
  const newer = index > 0 ? all[index - 1] : undefined;
  const older = index < all.length - 1 ? all[index + 1] : undefined;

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
          <h1 className="type-h1-md text-ink [text-wrap:wrap]">{story.title}</h1>
          <p className="mt-8 text-body font-medium leading-relaxed text-ink md:mt-10">
            {authors.map((a, i) => (
              <span key={a.name}>
                {cleanName(a.name)}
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

          <dl className="m-0 mt-10 grid grid-cols-2 border-y border-line md:grid-cols-[minmax(0,1.7fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1.5fr)]">
            {[
              { label: "Venue", value: story.category || "Unpublished" },
              { label: "Status", value: status === "published" ? "Published" : "Preprint" },
              {
                label: story.publication_date ? "Published online" : "Year",
                value: (
                  <span className="font-mono tabular">
                    {story.publication_date ? formatStoryDate(story.publication_date) : story.year}
                  </span>
                ),
              },
              {
                label: "DOI",
                value: doi ? <TextLink href={`https://doi.org/${doi}`}>{doi}</TextLink> : "None yet",
              },
            ].map((item, i) => (
              <div
                key={item.label}
                className={cn(
                  "min-w-0 py-4 pr-4 md:py-5 md:pr-6",
                  i % 2 === 1 && "border-l border-line pl-4",
                  i >= 2 && "border-t border-line md:border-t-0",
                  i > 0 && "md:border-l md:pl-6",
                )}
              >
                <dt className="meta">{item.label}</dt>
                <dd className="m-0 mt-1.5 text-body text-ink [overflow-wrap:anywhere]">{item.value}</dd>
              </div>
            ))}
          </dl>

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

      <StoryGlance story={story} />
      <StoryTakeaways story={story} />
      <StoryTaxonomySection story={story} />
      <StoryRoadAhead story={story} />

      <Section spacing="page" rule labelledBy="in-depth">
        <Container>
          <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
            <aside aria-label="On this page" className="lg:row-start-1">
              <details className="rounded border border-line lg:hidden">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-small font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  On this page
                  <CaretDown size={18} weight="bold" aria-hidden="true" />
                </summary>
                <nav aria-label="Story sections" className="border-t border-line px-4 py-2">
                  <TocList items={toc} />
                </nav>
              </details>
              <nav aria-label="Story sections" className="hidden lg:sticky lg:top-24 lg:block">
                <p className="meta mb-3">On this page</p>
                <div className="border-l-2 border-line">
                  <TocList items={toc} />
                </div>
              </nav>
            </aside>
            <div className="min-w-0 max-w-[68ch]">
              <h2 id="in-depth" className="type-h2-md text-ink">
                The story in depth
              </h2>
              <details className="group mt-8 rounded border border-line">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 px-5 text-small font-semibold text-ink transition-colors duration-150 ease-road hover:bg-surface [&::-webkit-details-marker]:hidden">
                  Read the abstract
                  <CaretDown
                    size={18}
                    weight="bold"
                    aria-hidden="true"
                    className="transition-transform duration-300 ease-road group-open:rotate-180"
                  />
                </summary>
                <p className="border-t border-line px-5 py-5 text-small leading-relaxed text-ink-2">{story.abstract}</p>
              </details>
              <Prose
                as="article"
                className="mt-10 md:mt-12 [&>h2:first-child]:mt-0 [&>h2:first-child]:border-t-0 [&>h2:first-child]:pt-0"
              >
                <StoryMdx source={story.source} />
              </Prose>
              <div className="mt-16">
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
