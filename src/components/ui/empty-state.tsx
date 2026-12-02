import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type EmptyStateProps = {
  /** Plain statement of what is missing, for example "No projects match these filters". */
  title: string;
  /** What the reader can do next. */
  description?: ReactNode;
  /** A Button or TextLink. */
  action?: ReactNode;
  className?: string;
};

/** Shown when a list is empty or a fetch failed. Left aligned, a lane of dashed paint above a display title. */
export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn("rounded border border-line bg-surface p-8 sm:p-12", className)}>
      <div aria-hidden="true" className="centerline mb-8 w-24" style={{ "--centerline-color": "var(--paint)" } as React.CSSProperties} />
      <h2 className="type-h3 max-w-[28ch] text-ink">{title}</h2>
      {description ? <p className="mt-3 max-w-[60ch] text-ink-2">{description}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
