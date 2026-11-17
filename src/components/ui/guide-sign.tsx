import Link from "next/link";
import type { ElementType, ReactNode } from "react";
import { ArrowRight, ArrowUp, ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";
import { NewTabNote } from "@/components/ui/new-tab-note";
import { isExternalHref, isFileHref } from "@/lib/links";

/** The white inset border of a guide sign (2px, inset 8px, 8px radius). Add to any `relative` green panel. */
export const signFrameClass =
  "before:pointer-events-none before:absolute before:inset-2 before:rounded-[8px] before:border-2 before:content-[''] before:border-sign-ink";

/** The same frame geometry with no border color, for a panel that is not green (the yellow course badge). */
export const signFrameShapeClass =
  "before:pointer-events-none before:absolute before:inset-2 before:rounded-[8px] before:border-2 before:content-['']";

type Size = "sm" | "md" | "lg";
type Arrow = "up-right" | "right" | "up";

type GuideSignProps = {
  /** Display-type line, for example "Open the tool". */
  title?: ReactNode;
  /** Body lines in Overpass 500. Do not put links in here when `href` is set. */
  children?: ReactNode;
  /** Makes the whole sign one link. */
  href?: string;
  /** Sign arrow, bold Phosphor. Default "up-right" with an href, none otherwise. Pass null for none. */
  arrow?: Arrow | null;
  size?: Size;
  /** Heading element for the title. Default "p". Use "h2" or "h3" when it names a section. */
  titleAs?: "p" | "h2" | "h3";
  className?: string;
  /** Extra classes for the body (children) wrapper. */
  bodyClassName?: string;
  /** Stretch to the height of the parent (h-full) and spread title and body, for equal-height rows. */
  fill?: boolean;
};

const PAD: Record<Size, string> = {
  sm: "px-7 py-6",
  md: "px-9 py-8",
  lg: "px-10 py-10 md:px-16 md:py-14",
};
const TITLE: Record<Size, string> = {
  sm: "type-card",
  md: "type-h3",
  lg: "type-h2",
};
const ARROW_SIZE: Record<Size, number> = { sm: 28, md: 40, lg: 72 };

/**
 * An interstate guide sign: green panel, 14px radius, a 2px white border inset 8px, white text and a sign arrow.
 * With `href` the whole sign is the link (focus ring included). Use two or three per page at most, never for
 * buttons or small chrome. Sizes: sm (inline callout), md (card-sized), lg (band-sized).
 */
export function GuideSign({ title, children, href, arrow, size = "md", titleAs = "p", className, bodyClassName, fill }: GuideSignProps) {
  const a: Arrow | null = arrow === undefined ? (href ? "up-right" : null) : arrow;
  const Icon = a === "right" ? ArrowRight : a === "up" ? ArrowUp : ArrowUpRight;
  const Title: ElementType = titleAs;

  const classes = cn(
    "group/sign relative block rounded-sign bg-sign text-sign-ink",
    signFrameClass,
    "transition-colors duration-150 ease-road",
    href && "hover:bg-sign-hover",
    PAD[size],
    fill && "h-full",
    className,
  );

  const body = (
    <span className={cn("relative flex items-start justify-between gap-6", fill && "h-full")}>
      <span className="flex min-w-0 flex-col gap-3">
        {title ? <Title className={cn(TITLE[size], "text-sign-ink [overflow-wrap:anywhere]")}>{title}</Title> : null}
        {children ? (
          <span className={cn("block font-medium", size === "sm" ? "text-small" : "text-body", "text-sign-ink", bodyClassName)}>
            {children}
          </span>
        ) : null}
      </span>
      {a ? (
        <Icon
          size={ARROW_SIZE[size]}
          weight="bold"
          aria-hidden="true"
          className="shrink-0 transition-transform duration-150 ease-road group-hover/sign:translate-x-0.5 group-hover/sign:-translate-y-0.5 motion-reduce:transition-none"
        />
      ) : null}
    </span>
  );

  if (!href) return <div className={classes}>{body}</div>;
  const external = isExternalHref(href);
  if (external || href.startsWith("mailto:") || isFileHref(href)) {
    return (
      <a href={href} className={classes} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        {body}
        {external ? <NewTabNote /> : null}
      </a>
    );
  }
  return (
    <Link href={href} className={classes}>
      {body}
    </Link>
  );
}
