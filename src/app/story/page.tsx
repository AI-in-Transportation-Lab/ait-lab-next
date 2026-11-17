import type { Metadata } from "next";
import { Container } from "@/components/ui/container";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { BigStat } from "@/components/ui/big-stat";
import { StoryRow } from "@/components/story/story-list-item";
import { getStories } from "@/lib/data/stories";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbList } from "@/lib/seo/jsonld";

export const metadata: Metadata = buildMetadata({
  title: "Paper stories",
  description:
    "Readable write-ups of the AIT Lab survey papers, with the key figures, the paper, the code and citations.",
  path: "/story",
});

export default function StoryIndexPage() {
  const stories = getStories();
  const years = stories.map((s) => s.year);
  const first = Math.min(...years);
  const last = Math.max(...years);

  return (
    <>
      <JsonLd data={breadcrumbList([{ name: "Paper stories", path: "/story" }])} />
      <PageHeader
        title="Paper stories"
        titleSize="xl"
        intro="Our survey papers, written up to read on a page."
        meta={
          <BigStat
            size="md"
            value={stories.length}
            label="paper stories"
            source={first === last ? String(first) : `${first} to ${last}`}
          />
        }
      />
      <Section spacing="page" labelledBy="all-stories">
        <Container>
          <h2 id="all-stories" className="sr-only">
            All paper stories
          </h2>
          <ul className="m-0 list-none p-0">
            {stories.map((s) => (
              <StoryRow key={s.slug} story={s} />
            ))}
          </ul>
        </Container>
      </Section>
    </>
  );
}
