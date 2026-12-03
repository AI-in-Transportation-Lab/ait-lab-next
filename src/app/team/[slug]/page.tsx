import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, Globe, Medal } from "@phosphor-icons/react/dist/ssr";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Centerline } from "@/components/ui/centerline";
import { Container } from "@/components/ui/container";
import { JsonLd } from "@/components/ui/json-ld";
import { Section } from "@/components/ui/section";
import { TextLink } from "@/components/ui/text-link";
import { getPersonLinks, getPersonWebsites } from "@/components/team/person-links";
import { PersonPhoto } from "@/components/team/person-photo";
import { OtherPeople } from "@/components/team/other-people";
import { PersonPublications } from "@/components/team/person-publications";
import { publicationsFor } from "@/lib/data/person-publications";
import { getPublications } from "@/lib/data/publications";
import { getPerson, getPersonSlugs } from "@/lib/data/team";
import { sortedAwards } from "@/lib/data/awards";
import { breadcrumbList, person as personJsonLd } from "@/lib/seo/jsonld";
import { buildMetadata } from "@/lib/seo/metadata";

export function generateStaticParams() {
  return getPersonSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/team/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = getPerson(slug);
  if (!p) notFound();
  return buildMetadata({
    title: p.name,
    description: `${p.name}, ${p.label}, at the AIT Lab at Texas State University. Biography, publications, awards and links.`,
    path: `/team/${p.slug}`,
  });
}

/** Display text for a website link: host and path without the scheme. */
function siteLabel(url: string) {
  const u = new URL(url);
  return `${u.hostname.replace(/^www\./, "")}${u.pathname === "/" ? "" : u.pathname}`;
}

const KIND_LABEL = { director: "Director", member: "Current member", fellow: "Fellow" } as const;

/** The slug is checked before anything renders, so an unknown slug returns a real 404 status. */
export default async function PersonPage({ params }: PageProps<"/team/[slug]">) {
  const { slug } = await params;
  const found = getPerson(slug);
  if (!found) notFound();
  return <PersonView params={params} />;
}


async function PersonView({ params }: Pick<PageProps<"/team/[slug]">, "params">) {
  const { slug } = await params;
  const p = getPerson(slug);
  if (!p) notFound();

  const links = getPersonLinks(p);
  const websites = getPersonWebsites(p);
  const paragraphs = p.bio.split(/\n{2,}/).filter((s) => s.trim());
  const path = `/team/${p.slug}`;
  const sameAs = [...links.filter((l) => l.external).map((l) => l.href), ...websites];
  const email = links.find((l) => l.key === "email");
  const all = await getPublications();
  // Dr. Das is on every paper; the About and Publications pages cover his list.
  const pubs =
    p.kind === "director" || !all.ok
      ? []
      : publicationsFor(p, all.items).map((x) => ({
          id: x.id,
          title: x.title,
          authors: x.authors,
          venue: x.venue,
          year: x.year,
          type: x.type,
          url: x.url,
          citations: x.citations,
          impactFactor: x.impactFactor,
          oaUrl: x.oaUrl,
          areas: x.areas,
          doi: x.doi,
          abstract: x.abstract,
          role: x.role,
        }));
  const crumbs = [
    { name: "Team", path: "/team" },
    { name: p.name, path },
  ];

  return (
    <>
      <JsonLd
        data={[
          breadcrumbList(crumbs),
          personJsonLd({
            name: p.name,
            path,
            jobTitle: p.label,
            image: p.image,
            email: email?.href.replace(/^mailto:/, ""),
            description: p.bio || undefined,
            sameAs,
          }),
        ]}
      />
      <header className="pt-12 md:pt-20">
        <Container>
          <Breadcrumbs items={crumbs} className="mb-8" />
          <div className="grid gap-x-12 gap-y-8 pb-10 md:pb-14 lg:grid-cols-12 lg:items-end">
            <PersonPhoto
              person={p}
              priority
              sizes="(min-width: 1024px) 440px, (min-width: 640px) 400px, 100vw"
              className="w-full max-w-[26rem] lg:col-span-4 lg:max-w-none"
            />
            <div className="min-w-0 lg:col-span-8">
              <p className="meta text-ink-2">{KIND_LABEL[p.kind]}</p>
              <h1 className="mt-3 type-h1 text-ink [overflow-wrap:anywhere]">{p.name}</h1>
              <p className="mt-5 max-w-[48ch] type-lead">{p.label}</p>
              {p.currentPosition ? (
                <p className="mt-4 max-w-[48ch] text-body text-ink [overflow-wrap:anywhere]">
                  <span className="block text-meta text-ink-3">Current position</span>
                  {p.currentPosition}
                </p>
              ) : null}
              {links.length || websites.length ? (
                <ul className="mt-8 flex flex-wrap gap-3" aria-label={`Links for ${p.name}`}>
                  {links.map(({ key, label, href, Icon }) => (
                    <li key={key} className="max-w-full">
                      <Button
                        href={href}
                        variant={key === "email" ? "primary" : "secondary"}
                        className="max-w-full py-2 text-left [&>span]:min-w-0 [&>span]:[overflow-wrap:anywhere]"
                        iconStart={<Icon size={18} aria-hidden="true" />}
                        aria-label={
                          key === "email"
                            ? `Email ${p.name}`
                            : `${label}, ${p.name}`
                        }
                      >
                        {label}
                      </Button>
                    </li>
                  ))}
                  {websites.map((url) => (
                    <li key={url} className="max-w-full">
                      <Button
                        href={url}
                        variant="secondary"
                        className="max-w-full py-2 text-left [&>span]:min-w-0 [&>span]:[overflow-wrap:anywhere]"
                        iconStart={<Globe size={18} aria-hidden="true" />}
                        aria-label={`Website, ${siteLabel(url)}`}
                      >
                        {siteLabel(url)}
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
          <Centerline />
        </Container>
      </header>

      <Section spacing="page" labelledBy="bio-h2">
        <Container>
          <div className="grid gap-x-12 gap-y-10 lg:grid-cols-12">
            <h2 id="bio-h2" className="type-h2 text-ink lg:col-span-4">
              Biography
            </h2>
            <div className="min-w-0 lg:col-span-8">
              {paragraphs.length ? (
                <div className="max-w-[68ch] space-y-5">
                  {paragraphs.map((para, i) => (
                    <p
                      key={i}
                      className={
                        i === 0 && paragraphs.length > 1
                          ? "text-[1.1875rem] leading-[1.55] text-ink sm:text-[1.3125rem] [text-wrap:pretty]"
                          : "text-body leading-relaxed text-ink-2 [text-wrap:pretty]"
                      }
                    >
                      {para}
                    </p>
                  ))}
                </div>
              ) : (
                <p className="text-body text-ink-2">No biography has been added yet.</p>
              )}
              {p.kind === "director" ? (
                <p className="mt-8 text-body">
                  <TextLink href="/about">More about Dr. Das</TextLink>
                </p>
              ) : null}
            </div>
          </div>
        </Container>
      </Section>

      {pubs.length ? (
        <Section spacing="page" rule labelledBy="pubs-h2">
          <Container>
            <h2 id="pubs-h2" className="mb-8 type-h2 text-ink">
              Publications
            </h2>
            <PersonPublications rows={pubs} name={p.name} />
          </Container>
        </Section>
      ) : null}

      {p.awards.length ? (
        <Section spacing="page" tone="surface" labelledBy="awards-h2">
          <Container>
            <div className="grid gap-x-12 gap-y-8 lg:grid-cols-12">
              <h2 id="awards-h2" className="type-h2 text-ink lg:col-span-4">
                Awards
              </h2>
              <ul className="m-0 list-none border-t-2 border-line-strong p-0 lg:col-span-8">
                {sortedAwards(p.awards).map((a, i) => (
                  <li
                    key={`${a.title}-${i}`}
                    className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-start gap-x-3 border-b border-line py-3 sm:grid-cols-[1.25rem_minmax(0,1fr)_6rem] sm:gap-x-5"
                  >
                    <Medal size={18} aria-hidden="true" className="mt-0.5 text-paint-ink" />
                    <div className="min-w-0">
                      <p className="text-body font-semibold leading-snug text-ink [overflow-wrap:anywhere] [text-wrap:pretty]">{a.title}</p>
                      {a.when || a.note ? (
                        <p className="mt-0.5 text-small leading-snug text-ink-2 [text-wrap:pretty]">
                          {a.when ? <span className="font-mono text-meta tabular text-ink-3">{a.when}</span> : null}
                          {a.when && a.note ? <span aria-hidden="true" className="px-1.5 text-ink-3">·</span> : null}
                          {a.note}
                        </p>
                      ) : null}
                    </div>
                    <p className="whitespace-nowrap text-right font-mono text-body font-medium leading-snug tabular text-ink">
                      {a.amount ?? null}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </Container>
        </Section>
      ) : null}

      <Section spacing="page" labelledBy="others-h2">
        <Container>
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <h2 id="others-h2" className="type-h3 text-ink">
              {p.kind === "fellow" ? "Other fellows" : "Other members"}
            </h2>
            <TextLink href="/team" className="inline-flex min-h-11 items-center gap-2">
              <ArrowLeft size={16} weight="bold" aria-hidden="true" />
              Back to the team
            </TextLink>
          </div>
          <OtherPeople person={p} />
        </Container>
      </Section>
    </>
  );
}
