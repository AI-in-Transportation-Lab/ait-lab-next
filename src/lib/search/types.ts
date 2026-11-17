/** Type codes keep the index small. */
export type SearchType =
  | "page"
  | "area"
  | "project"
  | "tool"
  | "person"
  | "alumni"
  | "story"
  | "thesis"
  | "course"
  | "news"
  | "trb"
  | "pub";

/** Compact wire format of one index entry. */
export type WireItem = {
  /** type */
  t: SearchType;
  /** title */
  n: string;
  /** secondary line */
  s?: string;
  /** href */
  h: string;
  /** 1 when href is external */
  x?: 1;
  /** extra keywords */
  k?: string;
  /** project number (projects only, drives the route shield) */
  p?: string;
  /** short sponsor label for the shield band (projects only) */
  b?: string;
  /** 1 when ongoing (projects only) */
  o?: 1;
};

export type SearchIndex = { v: 1; items: WireItem[] };
