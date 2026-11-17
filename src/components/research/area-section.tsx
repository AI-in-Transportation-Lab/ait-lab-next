import Link from "next/link";
import { CaretDown } from "@phosphor-icons/react/dist/ssr";
import { BigStat } from "@/components/ui/big-stat";
import { Card, CardFooter, CardMedia } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { RouteShield } from "@/components/ui/route-shield";
import { Section } from "@/components/ui/section";
import { TextLink } from "@/components/ui/text-link";
import { shortRange, sponsorInitials } from "@/components/projects/project-meta";
import { cn } from "@/lib/cn";
import type { Project } from "@/lib/data/projects";
import type { Tool } from "@/lib/data/tools";
import type { Publication } from "@/lib/data/publications";
import type { ResearchArea } from "@/lib/research-areas";
import { sponsorBand } from "./sponsor-band";

const VISIBLE_PROJECTS = 6;

export type AreaPaper = Pick<Publication, "id" | "title" | "url" | "venue" | "year">;

/** Whole-card link. The ring sits inside the card edge because Card clips overflow. */
const CARD_LINK = "focus-visible:shadow-none focus-visible:outline-none after:absolute after:inset-0 after:rounded focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-ink focus-visible:after:shadow-[inset_0_0_0_4px_var(--paint)]";

function ProjectTile({ project }: { project: Project }) {
  return (
    <Card as="li" interactive>
      <div className="flex min-w-0 items-start gap-4">
        <div className="flex h-12 w-16 shrink-0 items-center justify-center">
          <RouteShield
            number={project.number ?? undefined}
            initials={sponsorInitials(project.sponsor)}
            band={sponsorBand(project.sponsor)}
            size="md"
          />
        </div>
        <h4 className="clamp-3 min-w-0 text-body font-semibold leading-snug text-ink">
          <Link href={`/projects/${project.slug}`} className={CARD_LINK}>
            <span title={project.title}>{project.title}</span>
          </Link>
        </h4>
      </div>
      <CardFooter>
        <span className="meta">{shortRange(project)}</span>
      </CardFooter>
    </Card>
  );
}

function ToolTile({ tool }: { tool: Tool }) {
  return (
    <Card as="li" interactive media={<CardMedia src={tool.image} alt="" aspect="16/10" width={tool.imageSize?.width} height={tool.imageSize?.height} sizes="(min-width: 1024px) 240px, 50vw" />}>
      <h4 className="clamp-3 text-small font-semibold leading-snug text-ink">
        <a
          href={tool.url}
          target="_blank"
          rel="noopener noreferrer"
          title={tool.title}
          className={CARD_LINK}
        >
          {tool.title}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </h4>
      <p className="meta mt-auto pt-2">{tool.kindLabel}</p>
    </Card>
  );
}

function Subhead({ children }: { children: React.ReactNode }) {
  return <h3 className="type-h3 text-ink">{children}</h3>;
}

/** Everything that follows the area heading: projects, tools and papers. */
function ChapterBody({
  area,
  projects,
  tools,
  papers,
}: {
  area: ResearchArea;
  projects: Project[];
  tools: Tool[];
  papers: AreaPaper[];
}) {
  const head = projects.slice(0, VISIBLE_PROJECTS);
  const rest = projects.slice(VISIBLE_PROJECTS);
  const grid = "m-0 grid list-none gap-4 p-0 sm:grid-cols-2";
  return (
    <div className="min-w-0">
      <Subhead>Projects</Subhead>
      <ul className={`${grid} mt-5`} aria-label={`${area.name}: projects`}>
        {head.map((p) => (
          <ProjectTile key={p.slug} project={p} />
        ))}
      </ul>
      {rest.length ? (
        <details className="group mt-4">
          <summary className="inline-flex min-h-12 cursor-pointer list-none items-center gap-2 rounded border-2 border-line-strong px-4 text-small font-medium text-ink transition-colors duration-150 ease-road hover:border-ink hover:bg-surface active:translate-y-px [&::-webkit-details-marker]:hidden">
            <CaretDown size={18} weight="bold" aria-hidden="true" className="transition-transform duration-150 ease-road group-open:rotate-180" />
            <span className="group-open:hidden">Show {rest.length} more projects</span>
            <span className="hidden group-open:inline">Show fewer projects</span>
          </summary>
          <ul className={`${grid} mt-4`} aria-label={`${area.name}: more projects`}>
            {rest.map((p) => (
              <ProjectTile key={p.slug} project={p} />
            ))}
          </ul>
        </details>
      ) : null}

      {tools.length ? (
        <div className="mt-12">
          <Subhead>Related tools</Subhead>
          <ul className="m-0 mt-5 grid list-none grid-cols-2 gap-4 p-0 sm:grid-cols-3 xl:grid-cols-4">
            {tools.map((t) => (
              <ToolTile key={t.slug} tool={t} />
            ))}
          </ul>
        </div>
      ) : null}

      {papers.length ? (
        <div className="mt-12">
          <Subhead>Recent papers</Subhead>
          <ul className="m-0 mt-5 list-none border-t border-line-strong p-0">
            {papers.map((p) => (
              <li key={p.id} className="grid gap-x-8 gap-y-1 border-b border-line py-4 md:grid-cols-[minmax(0,1fr)_14rem]">
                <p className="clamp-fit-2 min-w-0 text-body font-medium text-ink">
                  <TextLink href={p.url} title={p.title} className="!inline">{p.title}</TextLink>
                </p>
                <p className="meta clamp-fit-2 md:text-right" title={p.venue}>
                  {[p.venue, p.year || null].filter(Boolean).join(", ")}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/**
 * One research area as a chapter. Chapters alternate strictly: heading on the left with content on the right,
 * then the mirror, and so on down the page. Below lg the heading always comes first.
 */
export function AreaSection({
  area,
  projects,
  tools,
  papers,
  side,
}: {
  area: ResearchArea;
  projects: Project[];
  tools: Tool[];
  papers: AreaPaper[];
  side: "left" | "right";
}) {
  const id = `area-${area.slug}`;
  const label = projects.length === 1 ? "project" : "projects";
  const right = side === "right";

  return (
    <Section id={area.slug} labelledBy={id} tone="bg" rule className="scroll-mt-10">
      <Container>
        <div className="grid gap-x-12 gap-y-10 lg:grid-cols-12">
          <div className={cn("lg:col-span-5", right && "lg:order-2 lg:col-start-8")}>
            <div className="lg:sticky lg:top-40">
              <h2 id={id} className="type-h2 max-w-[14ch] text-ink">
                {area.name}
              </h2>
              <p className="mt-6 max-w-[44ch] type-lead">{area.description}</p>
              <BigStat size="md" value={projects.length} label={label} className="mt-8" />
            </div>
          </div>
          <div className={cn("lg:col-span-7", right && "lg:order-1 lg:col-start-1")}>
            <ChapterBody area={area} projects={projects} tools={tools} papers={papers} />
          </div>
        </div>
      </Container>
    </Section>
  );
}
