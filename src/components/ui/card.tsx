import { FadeImage } from "@/components/ui/fade-image";
import { getImageMeta } from "@/lib/data/images";
import Link from "next/link";
import type { ElementType, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { LogoMark } from "@/components/site/logo";
import { NewTabNote } from "@/components/ui/new-tab-note";
import { isExternalHref } from "@/lib/links";

type Aspect = "16/10" | "4/3" | "4/5" | "1/1";

const ASPECT: Record<Aspect, string> = {
  "16/10": "aspect-[16/10]",
  "4/3": "aspect-[4/3]",
  "4/5": "aspect-[4/5]",
  "1/1": "aspect-square",
};

type CardProps = {
  children: ReactNode;
  /** Element, default div. Use "li" inside a list or "article" for a discrete item. */
  as?: ElementType;
  /** Hover changes the surface and border. Set when the card contains a CardLink. */
  interactive?: boolean;
  /**
   * Image area at the top, edge to edge. Pass a <CardMedia /> or any node. Its images zoom at most 1.03 on hover.
   * Keeps a fixed aspect ratio so mixed sources line up.
   */
  media?: ReactNode;
  className?: string;
};

/**
 * Dark surface with a hairline and 4px radius, a full-height flex column: in a grid row every card is the
 * same height. Put the title and body first, then a footer with `mt-auto` (or use <CardFooter>) so meta and
 * actions sit on the same line across cards. Use only for a discrete object (project, tool, person).
 * For a clickable card put one <CardLink> around the title: it stretches over the whole card.
 * Any other link inside the card needs `relative z-10`.
 */
export function Card({ children, as: Tag = "div", interactive, media, className }: CardProps) {
  return (
    <Tag
      className={cn(
        "group relative flex h-full min-w-0 flex-col overflow-hidden rounded border border-line bg-surface",
        "transition-colors duration-150 ease-road",
        interactive && "hover:border-line-strong hover:bg-raised",
        className,
      )}
    >
      {media}
      <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">{children}</div>
    </Tag>
  );
}

type CardMediaProps = {
  /** Image path. When absent, the fallback shows. */
  src?: string | null;
  alt?: string;
  width?: number;
  height?: number;
  aspect?: Aspect;
  sizes?: string;
  priority?: boolean;
  /** Shown instead of an image: a RouteShield, initials or nothing (then the logo mark shows). */
  fallback?: ReactNode;
  className?: string;
  /** CSS object-position for cropped images, for example "50% 20%" or "top". Default center. */
  objectPosition?: string;
  /** "cover" (default) crops to fill. "contain" shows the whole image (diagrams) on the page background, no hover zoom. */
  fit?: "cover" | "contain";
};

/** Fixed-aspect image area for Card. object-cover, 1.03 zoom on card hover, consistent no-image fallback. */
export function CardMedia({
  src,
  alt = "",
  width = 1200,
  height = 750,
  aspect = "16/10",
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
  priority,
  fallback,
  className,
  objectPosition,
  fit = "cover",
}: CardMediaProps) {
  const color = src && fit === "cover" ? getImageMeta(src)?.color : undefined;
  return (
    <div
      className={cn("relative w-full shrink-0 overflow-hidden border-b border-line bg-bg", ASPECT[aspect], className)}
      style={color ? { backgroundColor: color } : undefined}
    >
      {src ? (
        <FadeImage
          src={src}
          alt={alt}
          width={width}
          height={height}
          sizes={sizes}
          priority={priority}
          style={objectPosition ? { objectPosition } : undefined}
          className={cn(
            "size-full",
            fit === "contain"
              ? "object-contain p-3"
              : "object-cover transition-transform duration-500 ease-road group-hover:scale-[1.03] motion-reduce:transition-none",
          )}
        />
      ) : (
        <div aria-hidden={fallback ? undefined : true} className="flex size-full items-center justify-center bg-bg">
          {fallback ?? <LogoMark className="size-1/4 text-line-strong" />}
        </div>
      )}
    </div>
  );
}

/** Pinned to the bottom of a Card so meta and actions align across a row. */
export function CardFooter({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-4", className)}>{children}</div>;
}

/**
 * Classes that stretch a link's ::after over its positioned parent (a Card, a list row) so the whole parent is
 * the click target, with the focus ring drawn inside the edge (the Card clips overflow, so an outside ring is cut).
 * Rows with square corners use `stretchedRowLinkClass`; the parent must be `relative`.
 */
export const stretchedRowLinkClass =
  "after:absolute after:inset-0 after:content-[''] " +
  "focus-visible:shadow-none focus-visible:outline-none " +
  "focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-ink " +
  "focus-visible:after:shadow-[inset_0_0_0_4px_var(--paint)]";

/** `stretchedRowLinkClass` with the 4px card radius on the overlay. */
export const stretchedLinkClass = stretchedRowLinkClass + " after:rounded";

type CardLinkProps = {
  href: string;
  children: ReactNode;
  className?: string;
  title?: string;
};

/**
 * The one link of a clickable Card. Its ::after covers the card, so the whole card is the target.
 * External http(s) hrefs open in a new tab with a screen-reader note.
 */
export function CardLink({ href, children, className, title }: CardLinkProps) {
  if (isExternalHref(href)) {
    return (
      <a href={href} title={title} target="_blank" rel="noopener noreferrer" className={cn(stretchedLinkClass, className)}>
        {children}
        <NewTabNote />
      </a>
    );
  }
  return (
    <Link href={href} title={title} className={cn(stretchedLinkClass, className)}>
      {children}
    </Link>
  );
}
