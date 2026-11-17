import raw from "@/data/journal_impact_factors.json";

export interface ImpactFactor {
  journal: string;
  abbr: string;
  impactFactor: number;
}

export function getImpactFactors(): ImpactFactor[] {
  return raw.map((r) => ({ journal: r.journal, abbr: r.abbr, impactFactor: r.impact_factor }));
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * Find the impact factor for a venue name. Matches the full journal name, case and
 * punctuation insensitive, or a venue that starts with the journal name followed by
 * a colon ("Transportmetrica A: Transport Science" matches "Transportmetrica A").
 */
export function findImpactFactor(venue: string | undefined | null): ImpactFactor | undefined {
  if (!venue) return undefined;
  const v = norm(venue);
  if (!v) return undefined;
  const all = getImpactFactors();
  return (
    all.find((f) => norm(f.journal) === v) ??
    all.find((f) => {
      const j = f.journal.toLowerCase();
      const raw = venue.trim().toLowerCase();
      return raw.startsWith(j) && raw.slice(j.length).startsWith(":");
    })
  );
}
