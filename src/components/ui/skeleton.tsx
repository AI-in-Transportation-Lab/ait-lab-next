import { cn } from "@/lib/cn";

type SkeletonProps = {
  /** Size it to match the final content: h-4 w-40, aspect-video, and so on. */
  className?: string;
};

/** Placeholder block for content that loads on the client. Static, never pulses. */
export function Skeleton({ className }: SkeletonProps) {
  return <div aria-hidden="true" className={cn("rounded bg-line", className)} />;
}
