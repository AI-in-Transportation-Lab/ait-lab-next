import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ArrowUpRight, DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";
import { isExternalHref, isFileHref } from "@/lib/links";
import { NewTabNote } from "@/components/ui/new-tab-note";

type Icon = "right" | "up-right" | "download";

const ICONS = { right: ArrowRight, "up-right": ArrowUpRight, download: DownloadSimple } as const;
const NUDGE: Record<Icon, string> = {
  right: "group-hover/row:translate-x-0.5",
  "up-right": "group-hover/row:-translate-y-0.5 group-hover/row:translate-x-0.5",
  download: "group-hover/row:translate-y-0.5",
};

type RowLinkProps = {
  href: string;
  /** Main line, rendered in `type-h2-md text-ink`. May hold an sr-only prefix. */
  title: ReactNode;
  /** Second line below the title. Style it yourself: `<span className="meta">` or `text-body text-ink-2`. */
  meta?: ReactNode;
  /** Trailing 28px bold icon: "right" (internal), "up-right" (external), "download" (file). */
  icon: Icon;
  /** The band the list sits on. Hover fills one surface step above it: surface on bg, raised on surface. */
  band?: "bg" | "surface";
  className?: string;
};

/**
 * A full-width list row link: title, optional meta, trailing icon that nudges 2px on hover, a hairline below,
 * an inset focus ring. Wrap rows in `<ul className="border-t-2 border-line-strong">` with one `<li>` per row.
 * Internal hrefs use next/link, http(s) opens in a new tab with a screen-reader note, files and mailto use a
 * plain anchor.
 */
export function RowLink({ href, title, meta, icon, band = "bg", className }: RowLinkProps) {
  const Icon = ICONS[icon];
  const classes = cn(
    "group/row flex min-h-20 items-center justify-between gap-6 rounded border-b border-line px-0 py-4 md:px-3",
    "transition-colors duration-150 ease-road",
    band === "surface" ? "hover:bg-raised" : "hover:bg-surface",
    "focus-visible:[outline-offset:-2px] focus-visible:shadow-[inset_0_0_0_4px_var(--paint)]",
    className,
  );
  const external = isExternalHref(href);
  const body = (
    <>
      <span className="min-w-0">
        <span className="block type-h2-md text-ink">{title}</span>
        {meta ? <span className="block">{meta}</span> : null}
      </span>
      <Icon
        size={28}
        weight="bold"
        aria-hidden="true"
        className={cn("shrink-0 text-ink transition-transform duration-150 ease-road motion-reduce:transition-none", NUDGE[icon])}
      />
      {external ? <NewTabNote /> : null}
    </>
  );
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
        {body}
      </a>
    );
  }
  if (isFileHref(href) || href.startsWith("mailto:")) {
    return (
      <a href={href} className={classes}>
        {body}
      </a>
    );
  }
  return (
    <Link href={href} className={classes}>
      {body}
    </Link>
  );
}
