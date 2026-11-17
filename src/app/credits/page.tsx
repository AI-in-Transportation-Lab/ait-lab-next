import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { Container } from "@/components/ui/container";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbList } from "@/lib/seo/jsonld";

export const metadata: Metadata = buildMetadata({
  title: "Credits",
  description: "Who built the AIT Lab website, and the 3D models, typefaces and icons it uses, with their licenses.",
  path: "/credits",
});

const CC_BY = "https://creativecommons.org/licenses/by/3.0/";
const CC0 = "https://creativecommons.org/publicdomain/zero/1.0/";
const OFL = "https://openfontlicense.org/";

/** Models in the home page scene. Source of truth: public/models/LICENSE.md. */
const models: { title: string; author: string; href: string; license: "CC BY 3.0" | "CC0" }[] = [
  { title: "Mitsubishi L200", author: "Muhammad Reyhan", href: "https://poly.pizza/m/4qjS9tFhsJg", license: "CC BY 3.0" },
  { title: "Cargo Truck", author: "J-Toastie", href: "https://poly.pizza/m/Fy3WI3uXNQ", license: "CC BY 3.0" },
  { title: "Car", author: "Quaternius", href: "https://poly.pizza/m/Cz6yDaUcM9", license: "CC0" },
  { title: "Car", author: "Quaternius", href: "https://poly.pizza/m/unqqkULtRU", license: "CC0" },
  { title: "SUV", author: "Quaternius", href: "https://poly.pizza/m/xsMtZhBkxL", license: "CC0" },
  { title: "Police Car", author: "Quaternius", href: "https://poly.pizza/m/BwwnUrWGmV", license: "CC0" },
  { title: "Streetlight", author: "Quaternius", href: "https://poly.pizza/m/Wp6Eh4r9VX", license: "CC0" },
  { title: "Streetlight", author: "Quaternius", href: "https://poly.pizza/m/Bq1Qj4DAre", license: "CC0" },
  { title: "Twisted Tree", author: "Quaternius", href: "https://poly.pizza/m/GVTsMmuzv7", license: "CC0" },
  { title: "Tree", author: "Quaternius", href: "https://poly.pizza/m/qZtx0AHhcy", license: "CC0" },
  { title: "Pine", author: "Quaternius", href: "https://poly.pizza/m/igSu0cPoBz", license: "CC0" },
  { title: "Pine", author: "Quaternius", href: "https://poly.pizza/m/Zt62gceKXZ", license: "CC0" },
  { title: "Bush", author: "Quaternius", href: "https://poly.pizza/m/ooG6CkLyE8", license: "CC0" },
  { title: "Rock Large", author: "Quaternius", href: "https://poly.pizza/m/54jZKTAt5p", license: "CC0" },
  { title: "Rock Medium", author: "Quaternius", href: "https://poly.pizza/m/s1OJ3bBzqc", license: "CC0" },
];

const assets: { name: string; by: string; href: string; license: string; licenseHref: string }[] = [
  { name: "Barlow Condensed", by: "Jeremy Tribby", href: "https://fonts.google.com/specimen/Barlow+Condensed", license: "SIL OFL 1.1", licenseHref: OFL },
  { name: "Overpass and Overpass Mono", by: "Delve Withrington, Dave Bailey, Thomas Jockin", href: "https://overpassfont.org/", license: "SIL OFL 1.1", licenseHref: OFL },
  { name: "Phosphor Icons", by: "Helena Zhang and Tobias Fried", href: "https://phosphoricons.com/", license: "MIT", licenseHref: "https://github.com/phosphor-icons/homepage/blob/master/LICENSE" },
  { name: "Simple Icons (ORCID, ResearchGate, Google Scholar marks)", by: "Simple Icons contributors", href: "https://simpleicons.org/", license: "CC0", licenseHref: CC0 },
];

const link =
  "underline decoration-line-strong decoration-2 underline-offset-4 transition-colors duration-150 ease-road hover:text-ink hover:decoration-paint-ink";

function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={link}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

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
        <a
          href="https://gaurabchhetri.com.np"
          target="_blank"
          rel="noopener noreferrer"
          className="group/dev -mx-3 flex min-h-20 items-center justify-between gap-6 rounded border-y border-line px-3 py-4 transition-colors duration-150 ease-road hover:bg-surface"
        >
          <span className="min-w-0">
            <span className="block type-h2-md text-ink">Gaurab Chhetri</span>
            <span className="block text-body text-ink-2">Designed and built the site</span>
          </span>
          <ArrowUpRight
            size={28}
            weight="bold"
            aria-hidden="true"
            className="shrink-0 text-ink transition-transform duration-150 ease-road group-hover/dev:-translate-y-0.5 group-hover/dev:translate-x-0.5 motion-reduce:transition-none"
          />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </Block>

      <Block id="models" title="3D models" tone="surface">
        <p className="max-w-[65ch] text-body text-ink-2">
          The vehicles, streetlights, trees and rocks on the home page come from{" "}
          <Ext href="https://poly.pizza">Poly Pizza</Ext>. They were resized, recolored for Central Texas and compressed;
          nothing else was changed. The road, signs, terrain and buildings are drawn in code, and the Interstate shield
          follows the public-domain federal design.
        </p>
        <ul className="mt-8 border-t border-line">
          {models.map((m) => (
            <li
              key={m.href}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-0.5 border-b border-line py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem]"
            >
              <span className="min-w-0 font-semibold text-ink">
                <Ext href={m.href}>{m.title}</Ext>
              </span>
              <span className="meta col-start-1 row-start-2 sm:col-start-2 sm:row-start-1">by {m.author}</span>
              <span className="meta row-span-2 text-right sm:row-span-1">
                <Ext href={m.license === "CC0" ? CC0 : CC_BY}>{m.license}</Ext>
              </span>
            </li>
          ))}
        </ul>
      </Block>

      <Block id="type" title="Type and icons">
        <ul className="border-t border-line">
          {assets.map((a) => (
            <li
              key={a.name}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-0.5 border-b border-line py-3"
            >
              <span className="min-w-0">
                <span className="block font-semibold text-ink">
                  <Ext href={a.href}>{a.name}</Ext>
                </span>
                <span className="meta block">by {a.by}</span>
              </span>
              <span className="meta text-right">
                <Ext href={a.licenseHref}>{a.license}</Ext>
              </span>
            </li>
          ))}
        </ul>
      </Block>
    </>
  );
}
