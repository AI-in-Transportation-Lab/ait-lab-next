import type { ReactNode } from "react";
import { BigStat } from "./big-stat";

type StatProps = {
  /** The number, already formatted. Numbers count up on enter. */
  value: ReactNode;
  /** What the number counts. Required, so no number floats alone. */
  label: string;
  /** Where the number comes from, in mono small text. */
  source?: string;
  className?: string;
};

/** A number and the words that say what it counts. Display type, inner-page size. See BigStat for the large one. */
export function Stat({ value, label, source, className }: StatProps) {
  return <BigStat size="md" value={value} label={label} source={source} className={className} />;
}
