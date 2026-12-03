import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { BigStat } from "@/components/ui/big-stat";
import { StoryRoadRow } from "@/components/story/story-list-item";
import {
  StoryBrowser,
  StoryBrowserFallback,
  type StoryBrowserConfig,
  type StoryBrowserItem,
} from "@/components/story/story-browser";
import { getStories, storyStatus } from "@/lib/data/stories";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbList } from "@/lib/seo/jsonld";

export const metadata: Metadata = buildMetadata({
  title: "Paper stories",
  description:
    "Visual explainers of the AIT Lab survey papers: the main findings, how each field is organized, the open problems, the paper, the code and citations.",
  path: "/story",
});

export default function StoryIndexPage() {
  const stories = getStories();
  const items: StoryBrowserItem[] = stories.map((s) => ({
    slug: s.slug,
    status: storyStatus(s),
    haystack: [s.title, s.short_title, s.category, s.keywords.join(" "), s.authors.map((a) => a.name).join(" ")]
      .filter(Boolean)
      .join(" ")
      .toLowerCase(),
    card: <StoryRoadRow key={s.slug} story={s} />,
  }));
  const published = items.filter((i) => i.status === "published").length;
  const preprints = items.length - published;

  const config: StoryBrowserConfig = {
    search: { key: "q", label: "Search paper stories", placeholder: "Topic, title or author" },
    groups: [
      {
        key: "status",
        label: "Status",
        allLabel: "All",
        options: [
          { value: "published", label: "Published", count: published },
          { value: "preprint", label: "Preprint", count: preprints },
        ],
      },
    ],
  };

  return (
    <>
      <JsonLd data={breadcrumbList([{ name: "Paper stories", path: "/story" }])} />
      <PageHeader
        title="Paper stories"
        titleSize="xl"
        intro="The fields we have surveyed, and what we learned reading our way through them."
        meta={
          <div className="grid grid-cols-2 gap-x-6 text-left">
            <BigStat size="md" value={published} label="published" />
            <BigStat size="md" value={preprints} label="preprints" />
          </div>
        }
      />
      <Section spacing="none" className="pb-16 pt-4 md:pb-24" labelledBy="all-stories">
        <Container>
          <h2 id="all-stories" className="sr-only">
            All paper stories
          </h2>
          <Suspense fallback={<StoryBrowserFallback items={items} config={config} />}>
            <StoryBrowser items={items} config={config} />
          </Suspense>
        </Container>
      </Section>
    </>
  );
}
