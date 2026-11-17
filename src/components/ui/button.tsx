import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { NewTabNote } from "@/components/ui/new-tab-note";
import { isExternalHref, isFileHref } from "@/lib/links";

type Variant = "primary" | "secondary" | "ghost" | "on-sign";
type Size = "md" | "lg";

type Common = {
  variant?: Variant;
  /** md is 48px tall, lg is 56px. */
  size?: Size;
  children: ReactNode;
  /** Phosphor icon element, 18px, before the label. */
  iconStart?: ReactNode;
  /** Phosphor icon element, 18px, after the label. Slides 2px right on hover. */
  iconEnd?: ReactNode;
  className?: string;
};

type AsLink = Common & { href: string } & Omit<ComponentPropsWithoutRef<"a">, "href" | "className" | "children">;
type AsButton = Common & { href?: undefined } & Omit<ComponentPropsWithoutRef<"button">, "className" | "children">;

export type ButtonProps = AsLink | AsButton;

const base =
  "group/btn inline-flex min-h-12 select-none items-center justify-center gap-2.5 rounded border-2 px-5 text-[15px] font-bold leading-none " +
  "transition-[background-color,border-color,color,transform] duration-150 ease-road " +
  "active:translate-y-px disabled:pointer-events-none disabled:opacity-50";

const variants: Record<Variant, string> = {
  primary: "border-paint bg-paint text-on-paint hover:border-paint-hover hover:bg-paint-hover",
  secondary: "border-line-strong bg-transparent font-semibold text-ink hover:border-ink hover:bg-surface",
  ghost: "border-transparent bg-transparent font-semibold text-ink hover:bg-line",
  "on-sign": "border-sign-ink bg-transparent text-sign-ink hover:bg-sign-ink hover:text-sign",
};

/**
 * Button. Primary is the yellow fill with near-black text, secondary is a hairline that turns ink on hover,
 * "on-sign" is for use inside a green GuideSign or sign band. 48px tall (lg 56px), presses down 1px.
 * Pass `href` to render a link (plain anchor for files and external URLs), otherwise a <button type="button">.
 */
export function Button({
  variant = "primary",
  size = "md",
  iconStart,
  iconEnd,
  className,
  children,
  ...rest
}: ButtonProps) {
  const classes = cn(base, variants[variant], size === "lg" && "min-h-14 px-6 text-base", className);
  const content = (
    <>
      {iconStart}
      <span>{children}</span>
      {iconEnd ? (
        <span className="inline-flex transition-transform duration-150 ease-road group-hover/btn:translate-x-0.5">
          {iconEnd}
        </span>
      ) : null}
    </>
  );

  if (rest.href !== undefined) {
    const { href, ...anchor } = rest as Omit<AsLink, keyof Common>;
    const isMail = href.startsWith("mailto:");
    const external = isExternalHref(href);
    if (external || isMail || isFileHref(href)) {
      return (
        <a
          href={href}
          className={classes}
          {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          {...anchor}
        >
          {content}
          {external ? <NewTabNote /> : null}
        </a>
      );
    }
    return (
      <Link href={href} className={classes} {...anchor}>
        {content}
      </Link>
    );
  }

  const { type, ...button } = rest as Omit<AsButton, keyof Common>;
  return (
    <button type={type ?? "button"} className={classes} {...button}>
      {content}
    </button>
  );
}
