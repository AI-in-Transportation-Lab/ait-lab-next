import type { Metadata } from "next";
import { Suspense } from "react";
import { BigStat } from "@/components/ui/big-stat";
import { Container } from "@/components/ui/container";
import { FilterBar } from "@/components/ui/filter-bar";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { EarlierArticles, FeaturedArticles } from "@/components/news/featured-articles";
import { newsFilters } from "@/components/news/news-filters";
import { NewsTimeline } from "@/components/news/news-timeline";
import { TimelineView, type TimelineEntry } from "@/components/news/timeline-view";
import { getNews, getNewsArticles } from "@/lib/data/news";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbList } from "@/lib/seo/jsonld";

export const metadata: Metadata = buildMetadata({
  title: "News",
  description:
    "Funding awards, published papers, student and lab achievements from the AIT Lab at Texas State University, newest first.",
  path: "/news",
});

export default function NewsPage() {
  const all = getNews();
  const articles = getNewsArticles();
  const entries: TimelineEntry[] = all.map((n) => ({
    slug: n.slug,
    title: n.title,
    description: n.description,
    date: n.date,
    dateLabel: n.dateLabel,
    year: n.year,
    link: n.link,
    hasArticle: n.hasArticle,
    category: n.category,
  }));
  const first = all[all.length - 1].year;
  const last = all[0].year;

  return (
    <>
      <JsonLd data={breadcrumbList([{ name: "News", path: "/news" }])} />
      <PageHeader
        title="News"
        intro="Awards, papers and milestones from the lab and our students, newest first."
        meta={<BigStat size="md" value={all.length} label="news items" source={`${first} to ${last}`} />}
      />
      {articles.length ? (
        <Section spacing="page" labelledBy="news-articles-h2">
          <Container>
            <h2 id="news-articles-h2" className="mb-8 type-h2 text-ink">
              Recent full articles
            </h2>
            <FeaturedArticles items={articles.slice(0, 2)} />
            <EarlierArticles items={articles.slice(2)} />
          </Container>
        </Section>
      ) : null}
      <Section spacing="page" tone="surface" labelledBy="news-all-h2">
        <Container>
          <h2 id="news-all-h2" className="mb-8 type-h2 text-ink">
            All news by year
          </h2>
          <Suspense
            fallback={
              <>
                <FilterBar className="mb-10" {...newsFilters(entries)} summary={`${entries.length} news items`} />
                <TimelineView items={entries} />
              </>
            }
          >
            <NewsTimeline items={entries} />
          </Suspense>
        </Container>
      </Section>
    </>
  );
}
