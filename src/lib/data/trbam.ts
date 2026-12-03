import raw2026 from "@/data/trbam2026.json";
import raw2027 from "@/data/trbam2027.json";
import posters2027 from "@/data/trbam2027-posters.json";
import { clean, img } from "./util";

/** Meetings with a schedule in `src/data/trbam<year>.json`. */
export type TrbamYear = 2026 | 2027;

/** One row of `src/data/trbam<year>.json`. `note` is only on committee talks. */
type RawPaper = {
  id: string;
  title: string;
  date: string;
  dayOfWeek: string;
  time: string[];
  sessionType: string;
  location: string;
  note?: string;
  authors: { name: string; affiliation: string }[];
};

const SOURCES: Record<TrbamYear, RawPaper[]> = { 2026: raw2026, 2027: raw2027 };

export interface TrbamAuthor {
  name: string;
  affiliation: string;
}

export interface TrbamPaper {
  /** TRB paper number, "26-00136" or "27-05400"; for a committee talk, what it presents ("NCHRP Synthesis 671"). */
  id: string;
  title: string;
  /** ISO date. */
  date: string;
  dayOfWeek: string;
  /** "8:00 AM" */
  start: string;
  /** "9:45 AM" */
  end: string;
  /** "Poster", "Lectern (LS# 2043)" or "Committee meeting". */
  sessionType: string;
  /** "poster" | "lectern" | "meeting" (an invited talk at a TRB committee or work group meeting). */
  sessionKind: "poster" | "lectern" | "meeting";
  /** For a committee talk, where it is given. */
  note?: string;
  location: string;
  authors: TrbamAuthor[];
  /** The poster, when its PDF has been published: a preview image for the page and the PDF to download. */
  poster?: TrbamPoster;
}

export interface TrbamPoster {
  /** Preview of the poster under /public. */
  image: string;
  width: number;
  height: number;
  /** The PDF, hosted as a GitHub release asset so it stays out of the repository. */
  pdf: string;
  /** PDF size in bytes. */
  bytes: number;
}

/** Posters with a published PDF, by paper number. Previews live in public/images/trbam<year>/posters/<id>.avif. */
const POSTERS: Partial<Record<TrbamYear, Record<string, { pdf: string; bytes: number }>>> = { 2027: posters2027 };

function posterFor(year: TrbamYear, id: string): TrbamPoster | undefined {
  const p = POSTERS[year]?.[id];
  if (!p) return undefined;
  const image = `/images/trbam${year}/posters/${id}.avif`;
  const size = img(image);
  if (!size || !("width" in size) || !size.width || !size.height) return undefined;
  return { image, width: size.width, height: size.height, pdf: p.pdf, bytes: p.bytes };
}

export interface TrbamDay {
  date: string;
  dayOfWeek: string;
  /** "Monday, January 12" */
  label: string;
  papers: TrbamPaper[];
}

const minutes = (t: string) => {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(t.trim());
  if (!m) return 0;
  return ((Number(m[1]) % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0)) * 60 + Number(m[2]);
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/**
 * All presentations of one meeting, in schedule order (date, start time, title): 49 papers in 2026; 69 papers and
 * one committee talk in 2027.
 */
export function getTrbamPapers(year: TrbamYear = 2026): TrbamPaper[] {
  return SOURCES[year]
    .map((r): TrbamPaper => ({
      id: r.id,
      title: clean(r.title),
      date: r.date,
      dayOfWeek: r.dayOfWeek,
      start: r.time[0],
      end: r.time[1],
      sessionType: clean(r.sessionType),
      sessionKind: /^lectern/i.test(r.sessionType) ? "lectern" : /meeting/i.test(r.sessionType) ? "meeting" : "poster",
      note: r.note ? clean(r.note) : undefined,
      location: clean(r.location),
      authors: r.authors.map((a) => ({ name: clean(a.name), affiliation: clean(a.affiliation) })),
      poster: posterFor(year, r.id),
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || minutes(a.start) - minutes(b.start) || a.title.localeCompare(b.title));
}

/** Papers grouped by day, in date order. */
export function getTrbamDays(year: TrbamYear = 2026): TrbamDay[] {
  const days = new Map<string, TrbamDay>();
  for (const p of getTrbamPapers(year)) {
    let d = days.get(p.date);
    if (!d) {
      const [, mo, da] = p.date.split("-").map(Number);
      d = { date: p.date, dayOfWeek: p.dayOfWeek, label: `${p.dayOfWeek}, ${MONTHS[mo - 1]} ${da}`, papers: [] };
      days.set(p.date, d);
    }
    d.papers.push(p);
  }
  return [...days.values()];
}
