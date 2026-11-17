import { ArrowUpRight, CaretDown } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardMedia } from "@/components/ui/card";
import { RouteShield } from "@/components/ui/route-shield";
import type { Tool } from "@/lib/data/tools";

/** Serializable tool for lists and client components. */
export type ToolItem = Pick<
  Tool,
  "slug" | "title" | "description" | "kind" | "kindLabel" | "scale" | "url" | "image" | "imageSize" | "dateLabel"
> & {
  /** Other links of the tool, without the main url. */
  versions: { label: string; url: string }[];
  host: string;
  haystack: string;
  project: { slug: string; number: string | null; initials: string; band?: string; label: string } | null;
};

const SCALE_LABEL: Record<Tool["scale"], string> = {
  point: "Point",
  segment: "Segment",
  area: "Area",
  route: "Route",
  resource: "Resource",
};

export function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * One tool: a real screenshot at a fixed aspect (or the designed fallback), kind and scale as quiet meta,
 * a clamped title and description, then explicit buttons pinned to the bottom: "Open tool" (the latest
 * version), an "Other versions" disclosure when the tool has more links, and the project link with its shield.
 * The whole card opens the tool (its title link is stretched over the card, as on the project rows); the buttons
 * and links inside sit above it and keep their own targets.
 */
export function ToolCard({
  tool,
  showProject = true,
  priority,
  as,
}: {
  tool: ToolItem;
  showProject?: boolean;
  priority?: boolean;
  as?: React.ElementType;
}) {
  const project = showProject ? tool.project : null;
  const versions = tool.versions;
  return (
    <Card
      as={as ?? "article"}
      interactive
      media={
        <CardMedia
          src={tool.image}
          alt={tool.image ? `Screenshot of the ${tool.title} tool` : ""}
          width={tool.imageSize?.width}
          height={tool.imageSize?.height}
          aspect="16/10"
          priority={priority}
          sizes="(min-width: 1360px) 430px, (min-width: 1024px) 31vw, (min-width: 640px) 48vw, 100vw"
          className="[&_img]:object-left-top"
          fallback={
            <div className="flex flex-col items-center gap-3 text-center text-ink-3">
              <span className="font-display text-3xl font-semibold text-line-strong">No screenshot yet</span>
              <span className="meta">The tool still opens live</span>
            </div>
          }
        />
      }
    >
      <p className="meta">
        {tool.kindLabel}, {SCALE_LABEL[tool.scale].toLowerCase()} scale
      </p>
      <h3 className="type-card clamp-2 mt-2" title={tool.title}>
        <a
          href={tool.url}
          target="_blank"
          rel="noopener noreferrer"
          className={[
            "after:absolute after:inset-0 after:rounded after:content-['']",
            "focus-visible:shadow-none focus-visible:outline-none",
            "focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-ink",
            "focus-visible:after:shadow-[inset_0_0_0_4px_var(--paint)]",
          ].join(" ")}
        >
          {tool.title}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </h3>
      {tool.description ? <p className="clamp-fit-3 mt-3 text-small text-ink-2">{tool.description}</p> : null}
      <div className="relative z-10 mt-auto flex flex-col gap-3 pt-5">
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
                    <span className="sr-only">
                      , {tool.title} (opens in a new tab)
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <Button
            href={tool.url}
            variant="secondary"
            iconEnd={<ArrowUpRight size={18} weight="bold" aria-hidden="true" />}
          >
            Open tool
            <span className="sr-only">: {tool.title}</span>
          </Button>
          <span className="meta min-w-0 [overflow-wrap:anywhere]">{tool.host}</span>
        </div>
      </div>
      {project ? (
        <Link
          href={`/projects/${project.slug}`}
          className="group/proj relative z-10 -mx-4 mt-4 flex min-h-14 items-center gap-3 border-t border-line px-4 text-small text-ink-2 hover:text-ink sm:-mx-5 sm:px-5"
        >
          <RouteShield number={project.number} initials={project.initials} band={project.band} size="sm" />
          <span className="underline decoration-line-strong underline-offset-4 group-hover/proj:decoration-paint-ink group-hover/proj:[text-decoration-style:dashed]">
            {project.label}
          </span>
        </Link>
      ) : showProject ? (
        <div aria-hidden="true" className="-mx-4 mt-4 min-h-14 border-t border-transparent px-4 sm:-mx-5 sm:px-5" />
      ) : null}
    </Card>
  );
}
