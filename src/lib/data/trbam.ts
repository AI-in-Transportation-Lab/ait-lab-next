import raw from "@/data/trbam2026.json";
import { clean } from "./util";

export interface TrbamAuthor {
  name: string;
  affiliation: string;
}

export interface TrbamPaper {
  /** TRB paper number, "26-00136". */
  id: string;
  title: string;
  /** ISO date. */
  date: string;
  dayOfWeek: string;
  /** "8:00 AM" */
  start: string;
  /** "9:45 AM" */
  end: string;
  /** "Poster" or "Lectern (LS# 2043)". */
  sessionType: string;
  /** "poster" | "lectern" */
  sessionKind: "poster" | "lectern";
  location: string;
  authors: TrbamAuthor[];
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

/** All 49 papers, in schedule order (date, start time, title). */
export function getTrbamPapers(): TrbamPaper[] {
  return raw
    .map((r): TrbamPaper => ({
      id: r.id,
      title: clean(r.title),
      date: r.date,
      dayOfWeek: r.dayOfWeek,
      start: r.time[0],
      end: r.time[1],
      sessionType: clean(r.sessionType),
      sessionKind: /^lectern/i.test(r.sessionType) ? "lectern" : "poster",
      location: clean(r.location),
      authors: r.authors.map((a) => ({ name: clean(a.name), affiliation: clean(a.affiliation) })),
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || minutes(a.start) - minutes(b.start) || a.title.localeCompare(b.title));
}

/** Papers grouped by day, in date order. */
export function getTrbamDays(): TrbamDay[] {
  const days = new Map<string, TrbamDay>();
  for (const p of getTrbamPapers()) {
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
