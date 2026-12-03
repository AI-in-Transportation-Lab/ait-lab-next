import type { Metadata } from "next";
import { cn } from "@/lib/cn";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { BigStat } from "@/components/ui/big-stat";
import { TextLink } from "@/components/ui/text-link";
import { Button } from "@/components/ui/button";
import { PublicationsPerYearChart } from "@/components/visuals/publications-chart";
import { PublicationFallback } from "@/components/publications/publication-item";
import { PaperCard } from "@/components/publications/paper-card";
import { PublicationsBrowser } from "@/components/publications/publications-browser";
import { ScrollEnd } from "@/components/publications/scroll-end";
import { buildEras, type PublicationRow } from "@/components/publications/filters";
import { GOOGLE_SCHOLAR_PROFILE_URL, getPublications } from "@/lib/data/publications";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbList } from "@/lib/seo/jsonld";

export const metadata: Metadata = buildMetadata({
  title: "Publications",
  description:
    "Journal articles, conference papers, books and reports from the AIT Lab at Texas State University, on crash analysis, traffic safety and AI for transportation.",
  path: "/publications",
});

/** One heading block for every section on the page: display heading, one line of intro, the same gap below. */
function SectionHead({ title, intro, flush }: { title: string; intro?: string; /** No gap below (side-by-side layouts). */ flush?: boolean }) {
  return (
    <div className={cn("max-w-[60ch]", !flush && "mb-8")}>
      <h2 className="type-h2-md text-ink">{title}</h2>
      {intro ? <p className="mt-3 text-body text-ink-2">{intro}</p> : null}
    </div>
  );
}

/** "December 3, 2026" from an ISO time, in UTC so the server and the build agree. */
function formatDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

export default async function PublicationsPage() {
  const result = await getPublications();

  let body: React.ReactNode;
  let meta: React.ReactNode = null;
  let chart: React.ReactNode = null;
  let featured: React.ReactNode = null;

  if (result.ok) {
    const rows: PublicationRow[] = result.items.map((p) => ({
      id: p.id,
      title: p.title,
      authors: p.authors,
      venue: p.venue,
      year: p.year,
      type: p.type,
      url: p.url,
      citations: p.citations,
      impactFactor: p.impactFactor,
      oaUrl: p.oaUrl,
      areas: p.areas,
      abstract: p.abstract,
      doi: p.doi,
    }));
    const years = rows.map((r) => r.year).filter((y) => y > 0);
    const first = Math.min(...years);
    const latest = Math.max(...years);
    const counts = new Map<number, number>();
    for (const y of years) counts.set(y, (counts.get(y) ?? 0) + 1);
    const perYear = Array.from({ length: latest - first + 1 }, (_, i) => ({
      year: first + i,
      count: counts.get(first + i) ?? 0,
    }));

    const journals = new Set(rows.filter((r) => r.type === "journal" && r.venue).map((r) => r.venue.toLowerCase())).size;
    const citations = rows.reduce((n, r) => n + (r.citations ?? 0), 0);
    const updated = formatDate(result.fetchedAt);
    meta = (
      <div className="text-left">
        <div className="grid grid-cols-[auto_max-content_auto] gap-x-8 sm:gap-x-10 [&>*>p:first-child]:whitespace-nowrap">
          <BigStat size="md" value={rows.length} label="publications" />
          <BigStat size="md" value={citations} label="citations" />
          <BigStat size="md" value={journals} label="journals" />
        </div>
        {/* Where the numbers on the page come from; the details are on /credits. */}
        <p className="mt-5 text-small text-ink-3">
          Citations from <TextLink href="https://openalex.org">OpenAlex</TextLink>
          {updated ? <>, updated {updated}</> : null}. Impact factors from{" "}
          <TextLink href="https://jcr.clarivate.com/">
            Clarivate JCR
          </TextLink>{" "}
          2025.
        </p>
      </div>
    );
    // Consortium studies (OpenAlex cuts author lists over 100 names to "et al.") would fill this row with
    // papers where the lab is one of hundreds of authors, so they are left out here and kept in the list.
    const topCited = rows.filter((r) => !r.authors.endsWith("et al.")).sort((a, b) => (b.citations ?? 0) - (a.citations ?? 0)).slice(0, 3);
    featured = (
      <Section spacing="page">
        <Container>
          <SectionHead
            title="Most cited"
            intro="The three papers other researchers cite most, not counting large consortium studies."
          />
          <ol aria-label="Most cited papers" className="m-0 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {topCited.map((p) => (
              <PaperCard key={p.id} pub={p} />
            ))}
          </ol>
        </Container>
      </Section>
    );
    chart = (
      <Section spacing="page" tone="surface">
        <Container>
          <div className="grid gap-x-12 gap-y-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-4">
              <SectionHead title="Publications per year" intro={`How many we published each year since ${first}.`} flush />
            </div>
            <div className="min-w-0 rounded border border-line bg-bg p-4 sm:p-8 lg:col-span-8">
              <ScrollEnd className="overflow-x-auto" label="Publications per year chart">
                <div className="min-w-[34rem] [&_figcaption]:sticky [&_figcaption]:left-0 [&_figcaption]:max-w-[17rem] sm:[&_figcaption]:max-w-none">
                  <PublicationsPerYearChart data={perYear} highlightYear={latest} />
                </div>
              </ScrollEnd>
            </div>
          </div>
        </Container>
      </Section>
    );
    body = (
      <>
        <Suspense fallback={<PublicationFallback items={rows} label="Publications" />}>
          <PublicationsBrowser rows={rows} eras={buildEras(latest)} />
        </Suspense>
      </>
    );
  } else {
    body = (
      <EmptyState
        title="We could not load the publication list"
        description="Our full list is on Google Scholar, and this page will have it back shortly."
        action={
          <Button variant="secondary" href={GOOGLE_SCHOLAR_PROFILE_URL}>
            Open our Google Scholar profile
          </Button>
        }
      />
    );
  }

  return (
    <>
      <JsonLd data={breadcrumbList([{ name: "Publications", path: "/publications" }])} />
      <PageHeader
        title="Papers, books and reports"
        titleSize="xl"
        intro={
          <>
            Our research in print, from journal papers to reports for transportation agencies. Also on{" "}
            <TextLink href={GOOGLE_SCHOLAR_PROFILE_URL}>Google Scholar</TextLink>.
          </>
        }
        meta={meta}
      />
      {featured}
      {chart}
      <Section spacing="page" rule={!chart}>
        <Container>{body}</Container>
      </Section>
    </>
  );
}
