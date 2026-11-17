import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  isoDate,
  longRange,
  projectCrumb,
  projectDescription,
  projectPageTitle,
  sponsorBand,
  sponsorInitials,
} from "@/components/projects/project-meta";
import { ToolCard } from "@/components/tools/tool-card";
import { toToolItem } from "@/components/tools/tool-item";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Card, CardFooter, CardLink } from "@/components/ui/card";
import { Centerline } from "@/components/ui/centerline";
import { Container } from "@/components/ui/container";
import { JsonLd } from "@/components/ui/json-ld";
import { RouteShield } from "@/components/ui/route-shield";
import { Section } from "@/components/ui/section";
import { SponsorTag } from "@/components/ui/sponsor-tag";
import { StatusTag } from "@/components/ui/status-tag";
import { TextLink } from "@/components/ui/text-link";
import { cn } from "@/lib/cn";
import { getProject, getProjectSlugs, getProjects } from "@/lib/data/projects";
import { getToolsForProject } from "@/lib/data/tools";
import { breadcrumbList, researchProject } from "@/lib/seo/jsonld";
import { buildMetadata } from "@/lib/seo/metadata";
import { shortRange } from "@/components/projects/project-meta";

export function generateStaticParams() {
  return getProjectSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) notFound();
  // Two records can share a title; keep every page title and description unique.
  const twin = getProjects().some((o) => o.slug !== project.slug && o.title === project.title);
  const range = shortRange(project);
  return buildMetadata({
    title: twin ? `${range}: ${projectPageTitle(project)}` : projectPageTitle(project),
    description: twin ? `${range}. ${projectDescription(project)}` : projectDescription(project),
    path: `/projects/${project.slug}`,
  });
}

function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function money(n: number) {
  return `$${n.toLocaleString("en-US")}`;
}

/** The slug is checked before anything renders, so an unknown slug returns a real 404 status. */
export default async function ProjectPage(props: PageProps<"/projects/[slug]">) {
  const { slug } = await props.params;
  const found = getProject(slug);
  if (!found) notFound();
  return <ProjectView params={props.params} />;
}


async function ProjectView({ params }: Pick<PageProps<"/projects/[slug]">, "params">) {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) notFound();

  const path = `/projects/${project.slug}`;
  const crumb = projectCrumb(project);
  const tools = getToolsForProject(project.slug).map(toToolItem);
  const band = sponsorBand(project.sponsor);
  const initials = sponsorInitials(project.sponsor);

  const neighbors =
    project.sponsorKey === "other"
      ? []
      : getProjects()
          .filter((p) => p.sponsorKey === project.sponsorKey && p.slug !== project.slug)
          .sort(
            (a, b) =>
              Math.abs(a.startValue - project.startValue) - Math.abs(b.startValue - project.startValue) ||
              b.startValue - a.startValue,
          )
          .slice(0, 4);

  const links = project.links.map((l) => ({
    url: l.url,
    label: l.label && l.label !== l.url ? l.label : hostOf(l.url),
  }));
  const paragraphs = project.description.trim() ? project.description.split(/\n{2,}/) : [];
  const t = project.title.length;
  const titleClass = t <= 40 ? "type-h1" : t <= 90 ? "type-h1-md" : "type-h2";
  const hasMain = paragraphs.length > 0 || links.length > 0;

  return (
    <>
      <JsonLd
        data={[
          breadcrumbList([
            { name: "Projects", path: "/projects" },
            { name: crumb, path },
          ]),
          researchProject({
            name: project.title,
            path,
            description: projectDescription(project),
            sponsor: project.sponsor === "Other" ? undefined : project.sponsor,
            startDate: isoDate(project.start_date),
            endDate: isoDate(project.end_date),
            identifier: project.number ?? undefined,
          }),
        ]}
      />

      <header className="pt-12 md:pt-20">
        <Container>
          <Breadcrumbs
            items={[
              { name: "Projects", path: "/projects" },
              { name: crumb, path },
            ]}
            className="mb-8"
          />
          <div className="flex flex-col gap-8 pb-10 md:pb-14 lg:flex-row lg:items-center lg:gap-14">
            <div className="shrink-0">
              <RouteShield
                number={project.number}
                initials={initials}
                band={band}
                tone="authentic"
                size="lg"
                className="h-36 w-auto md:h-44 lg:h-56"
              />
            </div>
            <div className="min-w-0">
              <h1 className={cn(titleClass, "max-w-[26ch] text-ink [overflow-wrap:anywhere]")}>{project.title}</h1>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
                <StatusTag status={project.status} />
                <SponsorTag name={project.sponsor} colorKey={project.sponsorKey} />
                <span className="meta">{shortRange(project)}</span>
              </div>
            </div>
          </div>
          <Centerline />
        </Container>
      </header>

      <Section spacing="page" labelledBy="facts-h2">
        <Container>
          <div className="grid gap-x-12 gap-y-12 lg:grid-cols-12">
            {hasMain ? (
              <div className="min-w-0 lg:col-span-7">
                {paragraphs.length ? (
                  <>
                    <h2 className="type-h2-md">About this project</h2>
                    <div className="mt-6 max-w-[68ch] space-y-5 text-body leading-relaxed text-ink-2">
                      {paragraphs.map((para, i) => (
                        <p key={i}>{para}</p>
                      ))}
                    </div>
                  </>
                ) : null}
                {links.length ? (
                  <div className={paragraphs.length ? "mt-12" : undefined}>
                    <h2 className="type-h3">Links and reports</h2>
                    <ul className="m-0 mt-5 flex list-none flex-col items-start gap-3 p-0">
                      {links.map((l, i) => (
                        <li key={l.url} className="max-w-full">
                          <Button
                            href={l.url}
                            variant={i === 0 ? "primary" : "secondary"}
                            iconEnd={<ArrowUpRight size={18} weight="bold" aria-hidden="true" />}
                            className="h-auto max-w-full py-3 text-left [overflow-wrap:anywhere]"
                          >
                            {l.label}
                            <span className="sr-only"> (opens in a new tab)</span>
                            {l.label !== hostOf(l.url) ? (
                              <span className="ml-2 hidden font-mono text-meta font-normal opacity-70 sm:inline">
                                {hostOf(l.url)}
                              </span>
                            ) : null}
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}

            <aside aria-labelledby="facts-h2" className={cn("min-w-0", hasMain ? "lg:col-span-5" : "lg:col-span-12")}>
              <div className="rounded border border-line bg-surface p-5 sm:p-7">
                <h2 id="facts-h2" className="type-h3">
                  Project facts
                </h2>
                <dl className={cn("mt-4 divide-y divide-line border-y border-line", !hasMain && "lg:grid lg:grid-cols-2 lg:gap-x-12 lg:[&>div:nth-child(2)]:border-t-0")}>
                  <Fact label="Sponsor">
                    <SponsorTag name={project.sponsor} colorKey={project.sponsorKey} />
                  </Fact>
                  {project.number ? (
                    <Fact label="Number">
                      <span className="font-mono tabular [overflow-wrap:anywhere]">{project.number}</span>
                    </Fact>
                  ) : null}
                  <Fact label="Dates">
                    <span className="font-mono tabular">{longRange(project)}</span>
                  </Fact>
                  <Fact label="Status">
                    <StatusTag status={project.status} />
                  </Fact>
                  <Fact label="Our role">{project.PI_role}</Fact>
                  {project.investigators.length ? (
                    <Fact label="Investigators">
                      <ul className="m-0 list-none space-y-2 p-0">
                        {project.investigators.map((i) => (
                          <li key={`${i.name}-${i.role ?? ""}`}>
                            <span className="text-ink">{i.name}</span>
                            {i.role || i.affiliation ? (
                              <span className="block text-small text-ink-3">
                                {[i.role, i.affiliation].filter(Boolean).join(", ")}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </Fact>
                  ) : null}
                  {project.budget ? (
                    <Fact label="Budget">
                      <span className="font-mono tabular">
                        {project.budget.label}: {money(project.budget.amount)}
                      </span>
                    </Fact>
                  ) : null}
                </dl>
              </div>
            </aside>
          </div>
        </Container>
      </Section>

      {tools.length ? (
        <Section spacing="page" tone="surface" labelledBy="tools-h2">
          <Container>
            <h2 id="tools-h2" className="type-h2">
              Tools from this project
            </h2>
            <ul className="m-0 mt-8 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {tools.map((tool) => (
                <li key={tool.slug} className="min-w-0">
                  <ToolCard tool={tool} showProject={false} as="div" />
                </li>
              ))}
            </ul>
          </Container>
        </Section>
      ) : null}

      {neighbors.length ? (
        <Section spacing="page" labelledBy="more-h2">
          <Container>
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
              <h2 id="more-h2" className="type-h2">
                More from {project.sponsor}
              </h2>
              <p className="text-small">
                <TextLink href={`/projects?sponsor=${project.sponsorKey}`}>All {project.sponsor} projects</TextLink>
              </p>
            </div>
            <ul className="m-0 mt-8 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-4">
              {neighbors.map((n) => (
                <li key={n.slug} className="min-w-0">
                  <Card interactive>
                    <RouteShield number={n.number} initials={initials} band={band} size="md" />
                    <h3 className="mt-4 text-body font-semibold leading-snug text-ink clamp-3" title={n.title}>
                      <CardLink href={`/projects/${n.slug}`}>{n.title}</CardLink>
                    </h3>
                    <CardFooter className="pt-3">
                      <span className="meta">{shortRange(n)}</span>
                    </CardFooter>
                  </Card>
                </li>
              ))}
            </ul>
          </Container>
        </Section>
      ) : null}
    </>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-4 py-3 text-small text-ink-2 sm:grid-cols-[7rem_minmax(0,1fr)]">
      <dt className="meta pt-0.5">{label}</dt>
      <dd className="m-0 min-w-0">{children}</dd>
    </div>
  );
}
