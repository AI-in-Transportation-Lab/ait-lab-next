import type { Metadata } from "next";
import { Container } from "@/components/ui/container";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { BigStat } from "@/components/ui/big-stat";
import { GuideSign } from "@/components/ui/guide-sign";
import { ThesisEntry } from "@/components/theses/thesis-entry";
import { getTheses } from "@/lib/data/theses";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbList } from "@/lib/seo/jsonld";

export const metadata: Metadata = buildMetadata({
  title: "Theses and dissertations",
  description:
    "Theses and dissertations written in the AIT Lab at Texas State University, with the full document and the defense slides to download.",
  path: "/theses",
});

/**
 * Reference page for the design system: PageHeader, BigStat, Section, Container, Figure via ThesisEntry, a GuideSign,
 * buildMetadata and a JsonLd breadcrumb. Inner-page density.
 */
export default function ThesesPage() {
  const theses = getTheses();
  const years = theses.map((t) => t.year);
  const first = Math.min(...years);
  const last = Math.max(...years);

  return (
    <>
      <JsonLd data={breadcrumbList([{ name: "Theses", path: "/theses" }])} />
      <PageHeader
        title="Theses and dissertations"
        intro="Graduate work written in the lab. Each entry links to the full document and, where we have them, the defense slides."
        meta={
          <BigStat
            size="md"
            value={theses.length}
            label="theses and dissertations"
            source={first === last ? String(first) : `${first} to ${last}`}
          />
        }
      />
      <Section spacing="page">
        <Container>
          <div>
            {theses.map((t, i) => (
              <ThesisEntry key={t.slug} thesis={t} priority={i === 0} />
            ))}
          </div>
        </Container>
      </Section>
      <Section spacing="page">
        <Container>
          <GuideSign href="/research" arrow="right" size="lg" titleAs="h2" className="max-sm:px-6 max-sm:py-8 max-sm:[&_h2]:text-[1.75rem] max-sm:[&_svg]:size-9" title="Read about the research behind these theses">
            Research areas, funded projects and paper stories from the lab.
          </GuideSign>
        </Container>
      </Section>
    </>
  );
}
