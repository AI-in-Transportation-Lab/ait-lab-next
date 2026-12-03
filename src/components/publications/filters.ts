import type { Publication, PublicationType } from "@/lib/data/publications";

/** The fields the list needs. Abstracts and Scholar ids stay on the server. */
export type PublicationRow = Pick<
  Publication,
  "id" | "title" | "authors" | "venue" | "year" | "type" | "url" | "citations" | "impactFactor" | "oaUrl" | "areas" | "abstract" | "doi"
>;

export const TYPE_LABEL: Record<PublicationType, string> = {
  journal: "Journal article",
  conference: "Conference paper",
  book: "Book",
  report: "Report",
  preprint: "Preprint",
  other: "Other",
};

export const TYPE_ORDER: PublicationType[] = ["journal", "conference", "report", "book", "preprint", "other"];

export type EraOption = { value: string; label: string };

/**
 * Era buckets derived from the data: the latest four years, the five years before that, and
 * everything earlier. Values use one small grammar so old links keep working:
 * "2023+" (from a year), "2018-2022" (a range), "pre2018" (before a year).
 */
export function buildEras(latestYear: number): EraOption[] {
  const recent = latestYear - 3;
  const midStart = latestYear - 8;
  const midEnd = latestYear - 4;
  return [
    { value: `${recent}+`, label: `${recent} to now` },
    { value: `${midStart}-${midEnd}`, label: `${midStart} to ${midEnd}` },
    { value: `pre${midStart}`, label: `Before ${midStart}` },
  ];
}

/** Returns a year test for an era value, or null for "all" and anything unrecognized. */
export function eraTest(era: string): ((year: number) => boolean) | null {
  const e = era.trim().toLowerCase();
  let m = /^pre(\d{4})$/.exec(e);
  if (m) {
    const y = Number(m[1]);
    return (year) => year > 0 && year < y;
  }
  m = /^(\d{4})\+$/.exec(e);
  if (m) {
    const y = Number(m[1]);
    return (year) => year >= y;
  }
  m = /^(\d{4})-(\d{4})$/.exec(e);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    return (year) => year >= a && year <= b;
  }
  return null;
}

export type SortKey =
  | "newest"
  | "oldest"
  | "az"
  | "za"
  | "venue"
  | "venue-desc"
  | "if"
  | "if-asc"
  | "cites"
  | "cites-asc";

/** "newest", "oldest" and "az" are the values old links use, so they stay as they are. */
export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "az", label: "Title, A to Z" },
  { value: "za", label: "Title, Z to A" },
  { value: "venue", label: "Venue, A to Z" },
  { value: "venue-desc", label: "Venue, Z to A" },
  { value: "if", label: "Impact factor, high to low" },
  { value: "if-asc", label: "Impact factor, low to high" },
  { value: "cites", label: "Citations, most first" },
  { value: "cites-asc", label: "Citations, fewest first" },
];

export type SortColumn = "year" | "title" | "venue" | "impact" | "citations";

/** The two sort values behind each sortable column header: the first click uses `first`. */
export const COLUMN_SORTS: Record<SortColumn, { label: string; asc: string; desc: string; first: "asc" | "desc" }> = {
  year: { label: "Year", asc: "oldest", desc: "newest", first: "desc" },
  title: { label: "Title", asc: "az", desc: "za", first: "asc" },
  venue: { label: "Venue", asc: "venue", desc: "venue-desc", first: "asc" },
  impact: { label: "Impact factor", asc: "if-asc", desc: "if", first: "desc" },
  citations: { label: "Citations", asc: "cites-asc", desc: "cites", first: "desc" },
};

const text = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base", numeric: true });

/** Rows without the value always go last, in either direction. Ties keep the incoming (newest first) order. */
function byValue<T>(get: (r: PublicationRow) => T | undefined | "", cmp: (a: T, b: T) => number, dir: 1 | -1) {
  return (a: PublicationRow, b: PublicationRow) => {
    const x = get(a);
    const y = get(b);
    const hasX = x !== undefined && x !== "";
    const hasY = y !== undefined && y !== "";
    if (!hasX || !hasY) return hasX ? -1 : hasY ? 1 : 0;
    return dir * cmp(x as T, y as T);
  };
}

const num = (a: number, b: number) => a - b;
const COMPARATORS: Record<string, (a: PublicationRow, b: PublicationRow) => number> = {
  za: byValue((r) => r.title.trim(), text, -1),
  az: byValue((r) => r.title.trim(), text, 1),
  venue: byValue((r) => r.venue.trim(), text, 1),
  "venue-desc": byValue((r) => r.venue.trim(), text, -1),
  if: byValue((r) => r.impactFactor, num, -1),
  "if-asc": byValue((r) => r.impactFactor, num, 1),
  cites: byValue((r) => r.citations, num, -1),
  "cites-asc": byValue((r) => r.citations, num, 1),
};

export type PublicationQuery = {
  search: string;
  era: string;
  category: string;
  sort: string;
  /** Research area slug, see src/lib/research-areas.ts. */
  area: string;
  /** "1" keeps only papers that are free to read. */
  free: string;
  /** Legacy params from the old site. */
  year: string;
  journal: string;
};

/** Filter and sort. `rows` are newest first, so "newest" keeps the order and "oldest" reverses it. */
export function applyQuery(rows: PublicationRow[], q: PublicationQuery): PublicationRow[] {
  const terms = q.search.toLowerCase().split(/\s+/).filter(Boolean);
  const era = eraTest(q.era);
  // The old site wrote "all" for no filter.
  const types = q.category.split(",").filter((t) => t && t !== "all");
  const year = /^\d{4}$/.test(q.year) ? Number(q.year) : 0;
  const journal = q.journal.trim().toLowerCase();
  const areas = q.area.split(",").filter(Boolean);

  let out = rows.filter((r) => {
    if (era && !era(r.year)) return false;
    if (year && r.year !== year) return false;
    if (types.length && !types.includes(r.type)) return false;
    if (areas.length && !areas.some((a) => r.areas.includes(a))) return false;
    if (q.free === "1" && !r.oaUrl) return false;
    if (journal && !r.venue.toLowerCase().includes(journal)) return false;
    if (terms.length) {
      const hay = `${r.title} ${r.authors} ${r.venue} ${r.year || ""}`.toLowerCase();
      if (!terms.every((t) => hay.includes(t))) return false;
    }
    return true;
  });
  if (q.sort === "oldest") {
    out = [...out].reverse();
    // Unknown years sort last, not first.
    out = [...out.filter((r) => r.year > 0), ...out.filter((r) => r.year === 0)];
  } else if (COMPARATORS[q.sort]) {
    out = [...out].sort(COMPARATORS[q.sort]);
  }
  return out;
}
