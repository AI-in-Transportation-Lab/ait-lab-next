import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { CountUp } from "./count-up";

type BigStatProps = {
  /** The number. Numbers count up on enter; strings and nodes render as they are. */
  value: number | string | ReactNode;
  /** What the number counts. Required, so no number floats alone. */
  label: string;
  /** Text right after the number, for example "+" or "%". */
  suffix?: string;
  /** Where the number comes from. */
  source?: string;
  /** "lg" is the home-page row size, "md" the inner-page size. */
  size?: "md" | "lg";
  className?: string;
};

/** A display-type number and the words that say what it counts. Counts up once on enter, final value in the HTML. */
export function BigStat({ value, label, suffix, source, size = "lg", className }: BigStatProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <p className={cn(size === "lg" ? "type-stat" : "type-stat-md", "text-ink")}>
        {typeof value === "number" ? <CountUp value={value} /> : value}
        {suffix ? <span className="text-paint-ink">{suffix}</span> : null}
      </p>
      <p className="text-small font-medium text-ink-2 sm:text-body">{label}</p>
      {source ? <p className="meta">{source}</p> : null}
    </div>
  );
}
