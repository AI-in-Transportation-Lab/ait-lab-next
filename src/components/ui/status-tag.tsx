import { Check } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";

export type ProjectStatus = "ongoing" | "completed";

type StatusTagProps = {
  status: ProjectStatus;
  className?: string;
};

/**
 * Ongoing (filled green square) or completed (yellow check mark) with a text label.
 * The shapes differ, so it reads without color.
 */
export function StatusTag({ status, className }: StatusTagProps) {
  const ongoing = status === "ongoing";
  return (
    <span className={cn("inline-flex h-6 items-center gap-2 whitespace-nowrap text-small font-medium text-ink-2", className)}>
      {ongoing ? (
        <span aria-hidden="true" className="size-3 shrink-0 rounded-[2px] bg-ongoing" />
      ) : (
        <Check size={14} weight="bold" aria-hidden="true" className="shrink-0 text-paint-ink" />
      )}
      <span>{ongoing ? "Ongoing" : "Completed"}</span>
    </span>
  );
}
