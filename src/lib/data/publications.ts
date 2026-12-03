import data from "@/data/publications.json";
import { getPaperAreas } from "@/lib/research-areas";

export type PublicationType = "journal" | "conference" | "book" | "report" | "preprint" | "other";

export interface Publication {
  /** OpenAlex work id ("W4389067926"), or "gs-..." for a hand-kept item from publications-extra.json. */
  id: string;
  title: string;
  /** "A, B, C". Ends in ", et al." when OpenAlex truncates a very long author list. Empty when unknown. */
  authors: string;
  /** Journal, conference, publisher or repository. */
  venue: string;
  /** ISSN-L of the journal, when OpenAlex knows it. Used to join impact factors. */
  issn?: string;
  /** 0 when unknown. */
  year: number;
  month?: number;
  day?: number;
  type: PublicationType;
  /** The DOI link when there is one, else the publisher or repository page. */
  url: string;
  doi?: string;
  citations?: number;
  /** The first ~420 characters of the abstract (OpenAlex), for the drawn title page. */
  abstract?: string;
  /** Where anyone can read the paper for free (open access PDF or page), when there is one. */
  oaUrl?: string;
  /** Research area slugs whose paper keywords match the title, most specific first (src/lib/research-areas.ts). */
  areas: string[];
  /** Journal impact factor from journal_impact_factors.json, joined by ISSN or name. */
  impactFactor?: number;
  /** "openalex" (refreshed by scripts/update-publications.mjs) or "extra" (hand-kept, fixed citation count). */
  source: "openalex" | "extra";
}

export type PublicationsResult =
  | { ok: true; items: Publication[]; /** ISO time scripts/update-publications.mjs last wrote the file. */ fetchedAt: string }
  | { ok: false; error: string };

export const GOOGLE_SCHOLAR_PROFILE_URL = "https://scholar.google.com/citations?user=qK-YgxAAAAAJ&hl=en";

const items: Publication[] = (data.items as Omit<Publication, "areas">[]).map((p) => ({ ...p, areas: getPaperAreas(p.title) }));

/**
 * Publications from src/data/publications.json, built from OpenAlex by scripts/update-publications.mjs.
 * Bundled at build time, so it cannot fail at request time. Kept async with the old result shape so callers
 * did not have to change.
 */
export async function getPublications(): Promise<PublicationsResult> {
  return { ok: true, items, fetchedAt: data.updated };
}
