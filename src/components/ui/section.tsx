import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type SectionProps = {
  children: ReactNode;
  /** "page" is 56 to 80px of vertical space (inner pages). "home" is 80 to 128px. "none" adds nothing. */
  spacing?: "page" | "home" | "none";
  /** Full-bleed band. "surface" is a raised asphalt band, "sign" is a green guide-sign band (use rarely). */
  tone?: "bg" | "surface" | "sign";
  /** Draw a hairline above the section. */
  rule?: boolean;
  id?: string;
  /** id of the heading that names this section, for screen readers. */
  labelledBy?: string;
  className?: string;
};

/** Vertical rhythm for a block of page content. Put a Container inside. Bands run edge to edge. */
export function Section({
  children,
  spacing = "page",
  tone = "bg",
  rule,
  id,
  labelledBy,
  className,
}: SectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn(
        spacing === "page" && "py-14 md:py-20",
        spacing === "home" && "py-20 md:py-32",
        tone === "surface" && "border-y border-line bg-surface",
        tone === "sign" && "sign-scope",
        rule && tone === "bg" && "border-t border-line",
        className,
      )}
    >
      {children}
    </section>
  );
}
