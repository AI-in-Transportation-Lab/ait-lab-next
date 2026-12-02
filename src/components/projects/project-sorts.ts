import type { ProjectListItem } from "./project-meta";

type Cmp = (a: ProjectListItem, b: ProjectListItem) => number;

const text = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base", numeric: true });

/** Ongoing projects first by end date, soonest first; then completed ones, most recent end first. */
const byEnding: Cmp = (a, b) => {
  if (a.status !== b.status) return a.status === "ongoing" ? -1 : 1;
  return a.status === "ongoing" ? a.endValue - b.endValue : b.endValue - a.endValue;
};

/** Projects without a number always go last, in either direction. */
const byNumber =
  (dir: 1 | -1): Cmp =>
  (a, b) => {
    if (!a.number || !b.number) return a.number ? -1 : b.number ? 1 : 0;
    return dir * text(a.number, b.number);
  };

const byStatus =
  (dir: 1 | -1): Cmp =>
  (a, b) => (a.status === b.status ? byEnding(a, b) : dir * (a.status === "ongoing" ? -1 : 1));

export const SORTS: Record<string, Cmp> = {
  new: (a, b) => b.startValue - a.startValue,
  old: (a, b) => a.startValue - b.startValue,
  ending: byEnding,
  "end-late": (a, b) => b.endValue - a.endValue,
  num: byNumber(1),
  "num-desc": byNumber(-1),
  az: (a, b) => text(a.title, b.title),
  za: (a, b) => text(b.title, a.title),
  sponsor: (a, b) => text(a.sponsor, b.sponsor) || text(a.title, b.title),
  "sponsor-desc": (a, b) => text(b.sponsor, a.sponsor) || text(a.title, b.title),
  status: byStatus(1),
  "status-desc": byStatus(-1),
};

export const SORT_DEFAULT = "new";

export const SORT_OPTIONS = [
  { value: "new", label: "Start date, newest" },
  { value: "old", label: "Start date, oldest" },
  { value: "ending", label: "Ending soonest" },
  { value: "end-late", label: "End date, latest" },
  { value: "num", label: "Number, low to high" },
  { value: "num-desc", label: "Number, high to low" },
  { value: "az", label: "Title, A to Z" },
  { value: "za", label: "Title, Z to A" },
  { value: "sponsor", label: "Sponsor, A to Z" },
  { value: "sponsor-desc", label: "Sponsor, Z to A" },
  { value: "status", label: "Ongoing first" },
  { value: "status-desc", label: "Completed first" },
];

export type SortColumn = "number" | "title" | "sponsor" | "dates" | "status";

/** The two sort values behind each sortable column header: first click uses `first`. */
export const COLUMN_SORTS: Record<SortColumn, { label: string; asc: string; desc: string; first: "asc" | "desc" }> = {
  number: { label: "Number", asc: "num", desc: "num-desc", first: "asc" },
  title: { label: "Title", asc: "az", desc: "za", first: "asc" },
  sponsor: { label: "Sponsor", asc: "sponsor", desc: "sponsor-desc", first: "asc" },
  dates: { label: "Dates", asc: "old", desc: "new", first: "desc" },
  status: { label: "Status", asc: "status", desc: "status-desc", first: "asc" },
};
