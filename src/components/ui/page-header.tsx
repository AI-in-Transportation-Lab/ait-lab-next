import type { ReactNode } from "react";
import { Container } from "./container";
import { Breadcrumbs } from "./breadcrumbs";
import { Centerline } from "./centerline";
import type { BreadcrumbItem } from "@/lib/seo/jsonld";
import { cn } from "@/lib/cn";

type PageHeaderProps = {
  /** The page's one H1. Sentence case. */
  title: ReactNode;
  /** One or two plain sentences. */
  intro?: ReactNode;
  /** Small facts on the right at desktop (a Stat or two). */
  meta?: ReactNode;
  /** Buttons or links under the intro. */
  actions?: ReactNode;
  /** Trail for detail pages. Home is added. */
  breadcrumbs?: BreadcrumbItem[];
  /** Something to the left of the title, for example a RouteShield. */
  lead?: ReactNode;
  /** "xl" is the huge page H1, "md" is for long titles (project and story titles). Default: md when the title is over 48 characters. */
  titleSize?: "xl" | "md";
  className?: string;
};

/**
 * Top of every inner page: breadcrumbs, a huge display H1, intro in ink-2 at 60ch, optional meta and actions,
 * and a dashed centerline divider along the bottom. Left aligned. Has its own Container.
 */
export function PageHeader({
  title,
  intro,
  meta,
  actions,
  breadcrumbs,
  lead,
  titleSize,
  className,
}: PageHeaderProps) {
  const long = typeof title === "string" && title.length > 48;
  const size = titleSize ?? (long ? "md" : "xl");
  return (
    <header className={cn("pt-12 md:pt-20", className)}>
      <Container>
        {breadcrumbs?.length ? <Breadcrumbs items={breadcrumbs} className="mb-8" /> : null}
        <div className="grid gap-x-10 gap-y-8 pb-10 md:pb-14 lg:grid-cols-12 lg:items-end">
          <div className={cn(meta ? "lg:col-span-8" : "lg:col-span-12")}>
            {lead ? <div className="mb-6">{lead}</div> : null}
            <h1 className={cn(size === "xl" ? "type-h1" : "type-h1-md", "max-w-[18ch] text-ink", size === "md" && "max-w-[28ch]")}>
              {title}
            </h1>
            {intro ? <p className="mt-6 max-w-[60ch] type-lead">{intro}</p> : null}
            {actions ? <div className="mt-8 flex flex-wrap gap-3">{actions}</div> : null}
          </div>
          {meta ? <div className="lg:col-span-4 lg:justify-self-end lg:text-right">{meta}</div> : null}
        </div>
        <Centerline />
      </Container>
    </header>
  );
}
