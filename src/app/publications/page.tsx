import type { Metadata } from "next";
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
import { ImpactFactorTable } from "@/components/publications/impact-factor-table";
import { buildEras, type PublicationRow } from "@/components/publications/filters";
import { getImpactFactors } from "@/lib/data/impact-factors";
import { GOOGLE_SCHOLAR_PROFILE_URL, getPublications } from "@/lib/data/publications";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbList } from "@/lib/seo/jsonld";

export const metadata: Metadata = buildMetadata({
  title: "Publications",
  description:
    "Journal articles, conference papers, books and reports from the AIT Lab at Texas State University, on crash analysis, traffic safety and AI for transportation.",
  path: "/publications",
});

/** "December 3, 2026" from an ISO time, in UTC so the server and the build agree. */
function formatDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

export default async function PublicationsPage() {
  const result = await getPublications();
  const impactFactors = getImpactFactors();

  let body: React.ReactNode;
  let meta: React.ReactNode = null;
  let chart: React.ReactNode = null;
  let featured: React.ReactNode = null;
  let updated = "";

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
    updated = formatDate(result.fetchedAt);
    meta = (
      <div className="grid grid-cols-2 gap-x-6 gap-y-6 text-left sm:grid-cols-3 sm:gap-x-10">
        <BigStat size="md" value={rows.length} label="papers and reports" />
        <BigStat size="md" value={citations} label="citations" />
        <BigStat size="md" value={journals} label="journals" />
      </div>
    );
    // Consortium studies (OpenAlex cuts author lists over 100 names to "et al.") would fill this row with
    // papers where the lab is one of hundreds of authors, so they are left out here and kept in the list.
    const topCited = rows.filter((r) => !r.authors.endsWith("et al.")).sort((a, b) => (b.citations ?? 0) - (a.citations ?? 0)).slice(0, 3);
    featured = (
      <Section spacing="page">
        <Container>
          <div className="mb-8 max-w-[60ch]">
            <h2 className="type-h2-md text-ink">Most cited</h2>
            <p className="mt-3 text-body text-ink-2">The three papers other researchers cite most, not counting large consortium studies with more than 100 authors.</p>
          </div>
          <ol aria-label="Most cited papers" className="m-0 grid list-none gap-5 p-0 md:grid-cols-3">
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
              <h2 className="type-h2-md text-ink">Papers per year</h2>
              <p className="mt-4 max-w-[40ch] text-body text-ink-2">
Papers and reports we have published each year since {first}.
              </p>
            </div>
            <div className="min-w-0 rounded border border-line bg-bg p-4 sm:p-8 lg:col-span-8">
              <ScrollEnd className="overflow-x-auto" label="Papers per year chart">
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
            Journal articles, conference papers and reports from the lab, each with a link to read it. The list and
            citation counts update every week from <TextLink href="https://openalex.org">OpenAlex</TextLink>
            {updated ? <>, last on {updated}</> : null}. Also on our{" "}
            <TextLink href={GOOGLE_SCHOLAR_PROFILE_URL}>Google Scholar profile</TextLink>.
          </>
        }
        meta={meta}
      />
      {featured}
      <Section spacing="none" rule={!!featured} className="py-16 md:py-24">
        <Container>{body}</Container>
      </Section>
      {chart}
      <Section spacing="page" rule>
        <Container>
          <ImpactFactorTable factors={impactFactors} />
        </Container>
      </Section>
    </>
  );
}
