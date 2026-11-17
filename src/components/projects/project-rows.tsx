import Link from "next/link";
import { RouteShield } from "@/components/ui/route-shield";
import { SponsorTag } from "@/components/ui/sponsor-tag";
import { StatusTag } from "@/components/ui/status-tag";
import { cn } from "@/lib/cn";
import { ArrowDown, ArrowUp, ArrowsDownUp } from "@phosphor-icons/react/dist/ssr";
import type { ProjectListItem } from "./project-meta";
import { COLUMN_SORTS, type SortColumn } from "./project-sorts";

/** One column template for the header and every row, so columns line up whatever the text length. */
const COLUMNS = "lg:grid-cols-[4.5rem_minmax(0,1fr)_11rem_12rem_9rem] lg:gap-x-6";

/**
 * One project: shield with sponsor band, title (two lines, full title in the tooltip and on the page),
 * sponsor, dates, status and role. Hover adds a surface step and a yellow left edge without moving anything.
 */
export function ProjectRow({ project }: { project: ProjectListItem }) {
  return (
    <li
      className={cn(
        "group/row relative grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-1 border-b border-line px-3 py-3",
        "transition-colors duration-150 ease-road hover:bg-surface",
        COLUMNS,
      )}
    >
      <div className="row-span-2 flex items-center lg:row-span-1">
        <RouteShield number={project.number} initials={project.initials} band={project.band} size="md" />
      </div>
      <h3 className="min-w-0 text-body font-semibold leading-snug text-ink">
        <Link
          href={`/projects/${project.slug}`}
          title={project.title}
          className="clamp-fit-2 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-ink focus-visible:after:shadow-[inset_0_0_0_4px_var(--paint)]"
        >
          {project.title}
        </Link>
      </h3>
      <div className="col-start-2 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 lg:contents">
        <SponsorTag name={project.sponsor} colorKey={project.sponsorKey} className="min-w-0 lg:h-auto lg:min-h-6" />
        <p className="meta whitespace-nowrap">{project.dates}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 lg:flex-col lg:items-start lg:gap-x-0">
          <StatusTag status={project.status} />
          <p className="meta whitespace-nowrap">{project.role}</p>
        </div>
      </div>
    </li>
  );
}

const HEADER_COLUMNS: SortColumn[] = ["number", "title", "sponsor", "dates", "status"];

/**
 * Column headers. With `onSort` each one is a button: first click sorts by that column, the next reverses it.
 * `aria-sort` sits on the header cell and the arrow shows the current direction. Without `onSort`
 * (the server fallback) the labels are plain text.
 */
export function ProjectRowsHeader({ sort, onSort }: { sort?: string; onSort?: (value: string) => void }) {
  return (
    <div role="table" aria-label="Sort projects by column" className="hidden lg:block">
      <div role="rowgroup">
        <div role="row" className={cn("grid border-b border-line-strong px-3", COLUMNS)}>
          {HEADER_COLUMNS.map((col) => {
            const c = COLUMN_SORTS[col];
            const dir = sort === c.asc ? "asc" : sort === c.desc ? "desc" : null;
            return (
              <div
                key={col}
                role="columnheader"
                aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : onSort ? "none" : undefined}
                className="min-w-0"
              >
                {onSort ? (
                  <button
                    type="button"
                    onClick={() => onSort(dir ? (dir === "asc" ? c.desc : c.asc) : c.first === "asc" ? c.asc : c.desc)}
                    className={cn(
                      "-ml-2 inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded px-2 text-meta font-medium transition-colors duration-150 ease-road hover:bg-surface hover:text-ink active:translate-y-px",
                      dir ? "text-ink" : "text-ink-3",
                    )}
                  >
                    {c.label}
                    <span aria-hidden="true" className="inline-flex size-4 items-center justify-center">
                      {dir === "asc" ? (
                        <ArrowUp size={14} weight="bold" className="text-paint-ink" />
                      ) : dir === "desc" ? (
                        <ArrowDown size={14} weight="bold" className="text-paint-ink" />
                      ) : (
                        <ArrowsDownUp size={14} className="opacity-60" />
                      )}
                    </span>
                    <span className="sr-only">
                      {dir ? `, sorted ${dir === "asc" ? "ascending" : "descending"}. Activate to reverse.` : ". Activate to sort."}
                    </span>
                  </button>
                ) : (
                  <span className="meta inline-flex min-h-11 items-center">{c.label}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** The whole list. Server component, also used inside the client explorer. */
export function ProjectRows({
  projects,
  header = true,
  label,
  sort,
  onSort,
}: {
  projects: ProjectListItem[];
  header?: boolean;
  label: string;
  sort?: string;
  onSort?: (value: string) => void;
}) {
  return (
    <div className="-mx-3">
      {header ? <ProjectRowsHeader sort={sort} onSort={onSort} /> : null}
      <ul aria-label={label} className="m-0 list-none p-0">
        {projects.map((p) => (
          <ProjectRow key={p.slug} project={p} />
        ))}
      </ul>
    </div>
  );
}
