import { ArrowUpRight, CaretDown, GithubLogo } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, stretchedLinkClass } from "@/components/ui/card";
import { LaptopFrame } from "@/components/ui/laptop-frame";
import { NewTabNote } from "@/components/ui/new-tab-note";
import { cn } from "@/lib/cn";
import { RouteShield } from "@/components/ui/route-shield";
import type { Tool } from "@/lib/data/tools";

/** Serializable tool for lists and client components. */
export type ToolItem = Pick<
  Tool,
  | "slug"
  | "title"
  | "description"
  | "kind"
  | "kindLabel"
  | "category"
  | "categoryLabel"
  | "scale"
  | "url"
  | "repo"
  | "image"
  | "imageSize"
  | "date"
  | "dateLabel"
  | "year"
> & {
  /** Other links of the tool, without the main url. */
  versions: { label: string; url: string }[];
  /** Slugs of the research areas the tool belongs to. */
  areas: string[];
  /** Stage tone behind the laptop, 0 to 5. */
  tone: number;
  haystack: string;
  project: { slug: string; number: string | null; initials: string; band?: string; label: string } | null;
};

/** "Dashboard · 2026", with the platform when it is not the web: "Dashboard · Shiny app · 2025". */
export function toolMetaLine(tool: ToolItem) {
  return [tool.categoryLabel, tool.kind === "web" ? null : tool.kindLabel, tool.year].filter(Boolean).join(" · ");
}

/** The linked project as a route shield link, pinned to the top-left corner of the stage. */
function ProjectBadge({ project }: { project: NonNullable<ToolItem["project"]> }) {
  return (
    <Link
      href={`/projects/${project.slug}`}
      title={project.label}
      className="relative z-10 flex min-h-11 min-w-11 items-center justify-center rounded"
    >
      <RouteShield number={project.number} initials={project.initials} band={project.band} size="sm" />
      <span className="sr-only">{project.label}</span>
    </Link>
  );
}

function ToolImage({
  tool,
  priority,
  sizes,
  showProject,
}: {
  tool: ToolItem;
  priority?: boolean;
  sizes: string;
  showProject: boolean;
}) {
  return (
    <LaptopFrame
      src={tool.image}
      alt={tool.image ? `Screenshot of the ${tool.title} tool` : ""}
      width={tool.imageSize?.width}
      height={tool.imageSize?.height}
      priority={priority}
      sizes={sizes}
      tone={tool.tone}
      badge={showProject && tool.project ? <ProjectBadge project={tool.project} /> : null}
      fallback={
        <span className="flex flex-col items-center gap-[1cqw] text-center">
          <span className="font-display text-[4cqw] font-semibold leading-none text-line-strong">No screenshot yet</span>
          <span className="font-mono text-[2.2cqw] text-ink-3">The tool still opens live</span>
        </span>
      }
    />
  );
}

/** The title link. Stretched over the card, so the whole card opens the tool. */
function TitleLink({ tool }: { tool: ToolItem }) {
  return (
    <a href={tool.url} target="_blank" rel="noopener noreferrer" className={stretchedLinkClass}>
      {tool.title}
      <NewTabNote />
    </a>
  );
}

/** "Other versions" disclosure, then "Open tool" and "Code" on one row. Sits above the stretched title link. */
function ToolActions({ tool, className }: { tool: ToolItem; className?: string }) {
  const versions = tool.versions;
  // Software that runs locally links to its repository; one "View code" button stands in for both.
  const codeOnly = tool.repo === tool.url;
  return (
    <div className={cn("relative z-10 flex flex-col gap-3", className)}>
      {versions.length ? (
        <details className="group/ver">
          <summary className="-mx-2 inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded px-2 text-small font-medium text-ink-2 transition-colors duration-150 ease-road hover:bg-line hover:text-ink [&::-webkit-details-marker]:hidden">
            <CaretDown size={16} weight="bold" aria-hidden="true" className="shrink-0 transition-transform duration-150 ease-road group-open/ver:rotate-180" />
            <span>{versions.length === 1 ? "1 other version" : `${versions.length} other versions`}</span>
          </summary>
          <ul className="m-0 mt-1 flex list-none flex-wrap gap-2 p-0">
            {versions.map((v) => (
              <li key={v.url} className="min-w-0 max-w-full">
                <a
                  href={v.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`${v.label}: ${tool.title}`}
                  className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded border-2 border-line-strong px-3 text-small font-semibold text-ink transition-colors duration-150 ease-road hover:border-ink hover:bg-surface active:translate-y-px"
                >
                  <span className="min-w-0 [overflow-wrap:anywhere]">{v.label || "Version"}</span>
                  <ArrowUpRight size={14} weight="bold" aria-hidden="true" className="shrink-0" />
                  <span className="sr-only">, {tool.title}</span>
                  <NewTabNote />
                </a>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
        {codeOnly ? (
          <Button
            href={tool.url}
            variant="secondary"
            iconStart={<GithubLogo size={20} aria-hidden="true" />}
            iconEnd={<ArrowUpRight size={18} weight="bold" aria-hidden="true" />}
          >
            View code
            <span className="sr-only">: {tool.title} on GitHub</span>
          </Button>
        ) : (
          <Button href={tool.url} variant="secondary" iconEnd={<ArrowUpRight size={18} weight="bold" aria-hidden="true" />}>
            Open tool
            <span className="sr-only">: {tool.title}</span>
          </Button>
        )}
        {tool.repo && !codeOnly ? (
          <Button
            href={tool.repo}
            variant="ghost"
            className="px-3"
            iconStart={<GithubLogo size={20} aria-hidden="true" />}
            aria-label={`Source code for ${tool.title} on GitHub`}
          >
            Code
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/**
 * One tool in the grid: its real screenshot on a LaptopFrame (or the designed fallback on the screen), the
 * linked project's route shield pinned to the stage corner, kind and year as quiet meta on one line, a clamped
 * title and description, then the actions pinned to the bottom on one row ("Open tool", and "Code" when the
 * tool has a public repo).
 * The whole card opens the tool (its title link is stretched over the card); the buttons and links inside sit
 * above it and keep their own targets.
 */
export function ToolCard({
  tool,
  showProject = true,
  fullDescription = false,
  priority,
  as,
}: {
  tool: ToolItem;
  showProject?: boolean;
  fullDescription?: boolean;
  priority?: boolean;
  as?: React.ElementType;
}) {
  return (
    <Card
      as={as ?? "article"}
      interactive
      media={
        <ToolImage
          tool={tool}
          priority={priority}
          showProject={showProject}
          sizes="(min-width: 1360px) 330px, (min-width: 1024px) 24vw, (min-width: 640px) 38vw, 78vw"
        />
      }
    >
      <p className="meta">{toolMetaLine(tool)}</p>
      <h3 className="type-card clamp-2 mt-3" title={tool.title}>
        <TitleLink tool={tool} />
      </h3>
      {tool.description ? (
        <p className={cn("mt-3 text-small text-ink-2", !fullDescription && "clamp-fit-3")}>
          {tool.description}
        </p>
      ) : null}
      <ToolActions tool={tool} className="mt-auto pt-5" />
    </Card>
  );
}
