/** Short uppercase sponsor label for the RouteShield band (12 characters at most). Undefined when no sponsor is known. */
const KNOWN: Record<string, string> = {
  "Federal Motor Carrier Safety Administration (FMCSA)": "FMCSA",
  "USDOT (UTC CREATE)": "CREATE UTC",
  "REP, Texas State University": "TXST REP",
  "AAA Foundation for Traffic Safety": "AAA FTS",
  "National Academies": "NAT ACADEMY",
};

export function sponsorBand(sponsor: string | undefined | null): string | undefined {
  const s = (sponsor ?? "").trim();
  if (!s || s === "Other") return undefined;
  if (KNOWN[s]) return KNOWN[s];
  const upper = s.toUpperCase();
  if (upper.length <= 12) return upper;
  const paren = /\(([A-Za-z]{2,8})\)/.exec(s)?.[1];
  if (paren) return paren.toUpperCase();
  return s
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 12);
}
