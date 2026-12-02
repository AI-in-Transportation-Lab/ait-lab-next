import raw from "@/data/resources.json";
import { publicFileSize } from "@/components/theses/file-size";

export interface AnnualReport {
  year: number;
  /** PDF under /public. */
  href: string;
  /** "67.7 MB", read from the file at build time. Missing when the file is not found. */
  sizeLabel?: string;
}

export interface EventSchedule {
  /** Full event name. */
  name: string;
  /** "TRBAM 2026" */
  shortName: string;
  year: number;
  /** The schedule page on this site. */
  href: string;
  /** Printable PDF under /public, when there is one. */
  pdf?: string;
  pdfSizeLabel?: string;
}

/** Annual reports, newest first. Add one object to `annualReports` in src/data/resources.json for each new year. */
export function getAnnualReports(): AnnualReport[] {
  return [...raw.annualReports]
    .sort((a, b) => b.year - a.year)
    .map((r) => ({ year: r.year, href: r.pdf, sizeLabel: publicFileSize(r.pdf) }));
}

/** Conference schedules, newest first. Add one object to `eventSchedules` in src/data/resources.json for each event. */
export function getEventSchedules(): EventSchedule[] {
  return [...raw.eventSchedules]
    .sort((a, b) => b.year - a.year || a.shortName.localeCompare(b.shortName))
    .map((e) => ({
      name: e.name,
      shortName: e.shortName,
      year: e.year,
      href: e.page,
      pdf: e.pdf,
      pdfSizeLabel: e.pdf ? publicFileSize(e.pdf) : undefined,
    }));
}
