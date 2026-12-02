import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Container } from "@/components/ui/container";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { RowLink } from "@/components/ui/row-link";
import { Section } from "@/components/ui/section";
import { TextLink } from "@/components/ui/text-link";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbList } from "@/lib/seo/jsonld";

export const metadata: Metadata = buildMetadata({
  title: "Credits",
  description: "Who built the AIT Lab website, how its images were made, and the typefaces and icons it uses, with their licenses.",
  path: "/credits",
});

const CC0 = "https://creativecommons.org/publicdomain/zero/1.0/";
const OFL = "https://openfontlicense.org/";

const assets: { name: string; by: string; href: string; license: string; licenseHref: string }[] = [
  { name: "Barlow Condensed", by: "Jeremy Tribby", href: "https://fonts.google.com/specimen/Barlow+Condensed", license: "SIL OFL 1.1", licenseHref: OFL },
  { name: "Overpass and Overpass Mono", by: "Delve Withrington, Dave Bailey, Thomas Jockin", href: "https://overpassfont.org/", license: "SIL OFL 1.1", licenseHref: OFL },
  { name: "Phosphor Icons", by: "Helena Zhang and Tobias Fried", href: "https://phosphoricons.com/", license: "MIT", licenseHref: "https://github.com/phosphor-icons/homepage/blob/master/LICENSE" },
  { name: "Simple Icons (ORCID, ResearchGate, Google Scholar marks)", by: "Simple Icons contributors", href: "https://simpleicons.org/", license: "CC0", licenseHref: CC0 },
];

function Block({ id, title, children, tone }: { id: string; title: string; children: ReactNode; tone?: "surface" }) {
  return (
    <Section spacing="page" tone={tone} labelledBy={`${id}-h2`}>
      <Container>
        <div className="grid gap-x-12 gap-y-6 lg:grid-cols-12">
          <h2 id={`${id}-h2`} className="type-h2 text-ink lg:col-span-4">
            {title}
          </h2>
          <div className="min-w-0 lg:col-span-8">{children}</div>
        </div>
      </Container>
    </Section>
  );
}

export default function CreditsPage() {
  return (
    <>
      <JsonLd data={breadcrumbList([{ name: "Credits", path: "/credits" }])} />
      <PageHeader title="Credits" />

      <Block id="website" title="The website">
        <ul className="border-t-2 border-line-strong">
          <li>
            <RowLink
              href="https://gaurabchhetri.com.np"
              icon="up-right"
              title="Gaurab Chhetri"
              meta={<span className="text-body text-ink-2">Designed and built the site</span>}
            />
          </li>
        </ul>
      </Block>

      <Block id="images" title="Images" tone="surface">
        <div className="max-w-[65ch] space-y-4 text-body text-ink-2">
          <p>
            The home page scenes are drawn in code with WebGL. The aerial intersection and the highway interchange behind
            them are images generated with OpenAI&rsquo;s image model for this site, and the interchange&rsquo;s depth was
            estimated with <TextLink href="https://github.com/DepthAnything/Depth-Anything-V2">Depth Anything V2</TextLink>.
            The point-cloud interchange, the traffic camera and the research thrust figures are built from geometry in code.
          </p>
          <p>
            Team portraits are photos of each member. Their backgrounds were adjusted with generative AI so they share one
            look; faces, clothing and features are the members&rsquo; own.
          </p>
          <p>Covers of the books in development are our own typographic designs until the publishers release theirs.</p>
        </div>
      </Block>

      <Block id="type" title="Type and icons">
        <ul className="border-t-2 border-line-strong">
          {assets.map((a) => (
            <li
              key={a.name}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-0.5 border-b border-line py-3"
            >
              <span className="min-w-0">
                <span className="block font-semibold text-ink">
                  <TextLink href={a.href}>{a.name}</TextLink>
                </span>
                <span className="meta block">by {a.by}</span>
              </span>
              <span className="meta text-right">
                <TextLink href={a.licenseHref}>{a.license}</TextLink>
              </span>
            </li>
          ))}
        </ul>
      </Block>
    </>
  );
}
