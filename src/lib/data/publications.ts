import { cacheLife } from "next/cache";
import { findImpactFactor } from "./impact-factors";

export type PublicationType = "journal" | "conference" | "book" | "report" | "other";

export interface Publication {
  /** Google Scholar citation id when the export has one, otherwise a slug of the title and year. */
  id: string;
  title: string;
  /** "A, B, C" as exported. Empty when the export has no authors (about 80 items). */
  authors: string;
  authorList: string[];
  /** Journal, conference, book, institution or publisher, whichever the export has. */
  venue: string;
  /** 0 when unknown. */
  year: number;
  /** Publication date parts from the export, when present. */
  month?: number;
  day?: number;
  type: PublicationType;
  /** Best link to the paper: publisher page, then DOI, then the Google Scholar entry. */
  url: string;
  scholarUrl: string;
  doi?: string;
  abstract?: string;
  citations?: number;
  /** Journal impact factor, joined from journal_impact_factors.json. */
  impactFactor?: number;
}

export type PublicationsResult =
  | { ok: true; items: Publication[]; /** ISO time the export was last updated by the scraper. */ fetchedAt: string }
  | { ok: false; error: string };

export const PUBLICATIONS_SOURCE_URL =
  "https://raw.githubusercontent.com/AI-in-Transportation-Lab/google-scholar-scrapper/main/scholar-data-qK-YgxAAAAAJ.json";
export const GOOGLE_SCHOLAR_PROFILE_URL = "https://scholar.google.com/citations?user=qK-YgxAAAAAJ&hl=en";

interface RawItem {
  title?: string;
  url?: string;
  source_url?: string;
  total_citations?: string | number;
  year?: string | number;
  publication_date?: string;
  authors?: string;
  journal?: string;
  conference?: string;
  book?: string;
  publisher?: string;
  institution?: string;
  source?: string;
  report_number?: string;
  inventors?: string;
  description?: string;
  doi?: string;
}

const str = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : typeof v === "number" ? String(v) : "");

function parseDate(item: RawItem): { year: number; month?: number; day?: number } {
  const parts = str(item.publication_date)
    .split(/[/-]/)
    .map((p) => parseInt(p, 10));
  if (parts.length >= 1 && Number.isFinite(parts[0]) && parts[0] > 1000) {
    return {
      year: parts[0],
      month: Number.isFinite(parts[1]) ? parts[1] : undefined,
      day: Number.isFinite(parts[2]) ? parts[2] : undefined,
    };
  }
  const y = parseInt(str(item.year), 10);
  return { year: Number.isFinite(y) ? y : 0 };
}

function typeOf(item: RawItem): PublicationType {
  if (str(item.report_number) || str(item.institution)) return "report";
  if (str(item.book)) return "book";
  if (str(item.conference)) return "conference";
  if (str(item.journal)) return "journal";
  return "other";
}

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

export function normalizePublications(items: RawItem[]): Publication[] {
  const used = new Set<string>();
  const out: Publication[] = [];
  for (const item of items) {
    const title = str(item.title);
    if (!title) continue;
    const scholarUrl = str(item.url);
    const date = parseDate(item);
    let id = /citation_for_view=[^:]+:([^&]+)/.exec(scholarUrl)?.[1] ?? `${slug(title)}-${date.year}`;
    if (used.has(id)) id = `${id}-${used.size}`;
    used.add(id);
    const doi = str(item.doi) || undefined;
    const authors = str(item.authors);
    const venue = str(item.journal) || str(item.conference) || str(item.book) || str(item.institution) || str(item.publisher) || str(item.source);
    const citations = parseInt(str(item.total_citations), 10);
    out.push({
      id,
      title,
      authors,
      authorList: authors ? authors.split(/\s*,\s*/).filter((a) => a && a !== "...") : [],
      venue,
      year: date.year,
      month: date.month,
      day: date.day,
      type: typeOf(item),
      url: str(item.source_url) || (doi ? `https://doi.org/${doi}` : scholarUrl),
      scholarUrl,
      doi,
      abstract: str(item.description) || undefined,
      citations: Number.isFinite(citations) ? citations : undefined,
      impactFactor: findImpactFactor(str(item.journal))?.impactFactor,
    });
  }
  // Newest first, then by title, so the order is stable.
  return out.sort(
    (a, b) =>
      b.year - a.year ||
      (b.month ?? 0) - (a.month ?? 0) ||
      (b.day ?? 0) - (a.day ?? 0) ||
      a.title.localeCompare(b.title),
  );
}

/** Fetch and normalize the export. Throws on failure. Exported for scripts; pages use getPublications(). */
export async function fetchPublications(): Promise<{ items: Publication[]; fetchedAt: string }> {
  const res = await fetch(PUBLICATIONS_SOURCE_URL, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`The publication list returned HTTP ${res.status}.`);
  const json = (await res.json()) as { last_updated_utc?: string; data?: RawItem[] };
  if (!json || !Array.isArray(json.data)) throw new Error("The publication list had an unexpected shape.");
  return { items: normalizePublications(json.data), fetchedAt: json.last_updated_utc ?? "" };
}

/**
 * Cached for a day on success. A failure is returned, not thrown (a throw inside a cached function
 * fails the build), and is cached for only five minutes so the next request retries.
 */
async function loadPublications(): Promise<PublicationsResult> {
  "use cache";
  try {
    const { items, fetchedAt } = await fetchPublications();
    cacheLife("days");
    return { ok: true, items, fetchedAt };
  } catch (e) {
    cacheLife({ stale: 300, revalidate: 300, expire: 3600 });
    return { ok: false, error: e instanceof Error ? e.message : "The publication list could not be loaded." };
  }
}

/**
 * Publications from the lab's Google Scholar export, fetched on the server and cached for a day.
 * Never throws: on any failure it returns { ok: false, error }.
 */
export async function getPublications(): Promise<PublicationsResult> {
  try {
    return await loadPublications();
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "The publication list could not be loaded." };
  }
}
