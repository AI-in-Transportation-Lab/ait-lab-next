import type { ElementType, ReactNode } from "react";
import { cn } from "@/lib/cn";

type ContainerProps = {
  children: ReactNode;
  /** Element to render. Default div. */
  as?: ElementType;
  /** Narrow reading width (about 72ch) for long text. */
  narrow?: boolean;
  /** Up to 1920px for full-bleed media rows. Default is 1440px. */
  wide?: boolean;
  className?: string;
};

/**
 * Page width wrapper. Capped at 1440px (wide: 1920px). Gutters 16px, 24px from sm, 32px from lg.
 * Every page section sits in one.
 */
export function Container({ children, as: Tag = "div", narrow, wide, className }: ContainerProps) {
  return (
    <Tag
      className={cn(
        "mx-auto w-full px-4 sm:px-6 lg:px-8",
        narrow ? "max-w-[calc(72ch+4rem)]" : wide ? "max-w-[1920px]" : "max-w-[1440px]",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
