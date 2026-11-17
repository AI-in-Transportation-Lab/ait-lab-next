import { cn } from "@/lib/cn";

export type ProjectStatus = "ongoing" | "completed";

type StatusTagProps = {
  status: ProjectStatus;
  className?: string;
};

/**
 * Ongoing (filled green dot) or completed (hollow grey dot) with a text label.
 * The shapes differ, so it reads without color.
 */
export function StatusTag({ status, className }: StatusTagProps) {
  const ongoing = status === "ongoing";
  return (
    <span className={cn("inline-flex h-6 items-center gap-2 whitespace-nowrap text-small font-medium text-ink-2", className)}>
      <span
        aria-hidden="true"
        className={cn(
          "size-3 shrink-0 rounded-[2px] border-2",
          ongoing ? "border-ongoing bg-ongoing" : "border-completed bg-transparent",
        )}
      />
      <span>{ongoing ? "Ongoing" : "Completed"}</span>
    </span>
  );
}
