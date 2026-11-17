import Link from "next/link";
import type { ComponentPropsWithoutRef } from "react";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";
import { NewTabNote } from "@/components/ui/new-tab-note";
import { isExternalHref, isFileHref } from "@/lib/links";

type TextLinkProps = Omit<ComponentPropsWithoutRef<"a">, "href"> & {
  href: string;
  /** Force the external treatment (new tab, arrow). Detected from http(s) URLs by default. */
  external?: boolean;
};

export const textLinkClass =
  "underline decoration-paint-ink/60 decoration-2 underline-offset-4 " +
  "transition-[text-decoration-color,color] duration-150 ease-road " +
  "hover:decoration-paint-ink hover:decoration-2 hover:[text-decoration-style:dashed] " +
  "focus-visible:decoration-paint-ink focus-visible:[text-decoration-style:dashed]";

/**
 * Inline link. A quiet solid underline at rest, a dashed centerline underline on hover and focus.
 * External links open in a new tab and get a small arrow.
 */
export function TextLink({ href, external, className, children, ...rest }: TextLinkProps) {
  const isExternal = external ?? isExternalHref(href);
  if (isExternal) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(textLinkClass, "inline-flex items-baseline gap-0.5", className)}
        {...rest}
      >
        {children}
        <ArrowUpRight size={14} weight="bold" aria-hidden="true" className="self-center" />
        <NewTabNote />
      </a>
    );
  }
  if (isFileHref(href) || href.startsWith("mailto:")) {
    return (
      <a href={href} className={cn(textLinkClass, className)} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={cn(textLinkClass, className)} {...rest}>
      {children}
    </Link>
  );
}
