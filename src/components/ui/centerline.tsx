import { cn } from "@/lib/cn";

type CenterlineProps = {
  /** "paint" draws yellow dashes. Default is a quiet grey. */
  tone?: "quiet" | "paint";
  /** Thicker 4px dashes for section dividers. */
  thick?: boolean;
  className?: string;
};

/** Dashed road-paint divider. Decorative. One of the three road elements. */
export function Centerline({ tone = "quiet", thick, className }: CenterlineProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("centerline w-full", thick && "centerline-thick", className)}
      style={tone === "paint" ? ({ "--centerline-color": "var(--paint)" } as React.CSSProperties) : undefined}
    />
  );
}
