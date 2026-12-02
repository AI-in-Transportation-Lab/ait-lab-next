import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type ChipProps = {
  children: ReactNode;
  /** Pressed (selected) state. Sets aria-pressed on buttons and aria-current on links. */
  pressed?: boolean;
  /** Optional mono count shown after the label. */
  count?: number;
  /** Render as a link (for server-side filters). Otherwise a button. */
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
};

const base =
  "inline-flex h-11 min-w-14 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border-2 px-4 text-small font-medium " +
  "transition-[background-color,border-color,color] duration-150 ease-road active:translate-y-px";

/** Filter chip. The only pill on the site. Fixed 44px height; pressed is a yellow fill, never color alone (also aria-pressed). */
export function Chip({ children, pressed, count, href, onClick, disabled, className }: ChipProps) {
  const classes = cn(
    base,
    pressed
      ? "border-paint bg-paint font-semibold text-on-paint"
      : "border-line-strong bg-transparent text-ink hover:border-ink hover:bg-surface",
    disabled && "pointer-events-none opacity-50",
    className,
  );
  const inner = (
    <>
      <span>{children}</span>
      {count !== undefined ? <span className="font-mono text-meta tabular opacity-80">{count}</span> : null}
    </>
  );
  if (href) {
    return (
      <Link href={href} className={classes} aria-current={pressed ? "true" : undefined}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" className={classes} aria-pressed={pressed ?? false} onClick={onClick} disabled={disabled}>
      {inner}
    </button>
  );
}
