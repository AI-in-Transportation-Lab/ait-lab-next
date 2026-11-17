/** Short uppercase sponsor label for the top band of a route shield (12 characters at most). */
const BANDS: Record<string, string> = {
  "Texas State University (REP)": "TXST",
  "AAA Foundation for Traffic Safety": "AAAFTS",
  "National Academies": "NASEM",
};

export function sponsorBand(sponsor: string): string {
  const known = BANDS[sponsor];
  if (known) return known;
  return sponsor.toUpperCase().slice(0, 12);
}

/** "Ends Aug 2028": month shortened to three letters, or just the year when the data has no month. */
export function endsLabel(label: string): string {
  return `Ends ${label.replace(/^([A-Za-z]{3})[A-Za-z]*/, "$1")}`;
}
