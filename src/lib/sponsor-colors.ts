/**
 * Sponsor palette for charts and the SponsorTag swatch.
 *
 * One set of hex values serves both themes. Every color sits in the luminance band that
 * clears 3:1 against the light surfaces (#FBFBFA, #F4F5F3) and the dark ones (#191C1F, #111315).
 *
 *   key                  hex      light surface / light bg / dark surface / dark bg
 *   txdot                #3590BF  3.44 / 3.26 / 4.80 / 5.23
 *   fhwa                 #AB5E08  4.68 / 4.43 / 3.53 / 3.84
 *   nchrp                #479D39  3.30 / 3.12 / 5.01 / 5.45
 *   safed-utc            #815AC4  4.84 / 4.58 / 3.42 / 3.72
 *   usdot                #CE3E59  4.55 / 4.31 / 3.63 / 3.95
 *   fra                  #188865  4.27 / 4.04 / 3.87 / 4.21
 *   atlas-utc            #AF4498  4.94 / 4.68 / 3.34 / 3.64
 *   national-academies   #6385FC  3.22 / 3.05 / 5.13 / 5.58
 *   other (neutral)      #868C95  3.27 / 3.10 / 5.05 / 5.50
 *
 * Color-blind check (Machado 2009 matrices at full severity, CIE Lab distance, all nine
 * colors pairwise): smallest distance is 23.2 for normal vision, 16.1 for deuteranopia,
 * 16.1 for protanopia and 11.7 for tritanopia. The palette was found by a search that
 * maximized the worst pair under all of these, with hues spread around the wheel and no
 * yellow, because yellow is reserved for the accent (--paint).
 *
 * Color is never the only cue. Every swatch has a text label next to it, and charts
 * separate neighbours with a gap in the background color.
 *
 * Keys are the lowercase slugs produced by the data loader (`sponsorKey`).
 */
const PALETTE: Record<string, string> = {
  txdot: "#3590BF",
  fhwa: "#AB5E08",
  nchrp: "#479D39",
  "safed-utc": "#815AC4",
  usdot: "#CE3E59",
  fra: "#188865",
  "atlas-utc": "#AF4498",
  "national-academies": "#6385FC",
};

export const NEUTRAL_SPONSOR_COLOR = "#868C95";

/** Key used for the grouped "Other" sponsor. Matches the data loader's key for unnamed sponsors. */
export const OTHER_SPONSOR_KEY = "other";

/** Maximum number of sponsors that get their own color. */
export const MAIN_SPONSOR_LIMIT = 8;

/** Swatch color for a sponsor key. Unknown sponsors get the neutral default. */
export function sponsorColor(key: string | undefined | null): string {
  if (!key) return NEUTRAL_SPONSOR_COLOR;
  return PALETTE[key.trim().toLowerCase()] ?? NEUTRAL_SPONSOR_COLOR;
}

const PALETTE_ORDER = Object.keys(PALETTE);

export type SponsorCount = { key: string; name: string; count: number };

/**
 * The grouping rule shared by the timeline legend and the share bar.
 * The sponsors with their own palette color, largest first (ties keep palette order), stay
 * as they are, up to MAIN_SPONSOR_LIMIT. Everything else, including unnamed sponsors,
 * folds into one "Other" entry that is always last.
 */
export function groupSponsors(sponsors: SponsorCount[]): SponsorCount[] {
  const merged = new Map<string, SponsorCount>();
  for (const s of sponsors) {
    const key = s.key.trim().toLowerCase();
    const e = merged.get(key);
    if (e) e.count += s.count;
    else merged.set(key, { key, name: s.name, count: s.count });
  }
  const order = (k: string) => {
    const i = PALETTE_ORDER.indexOf(k);
    return i === -1 ? 99 : i;
  };
  const all = [...merged.values()];
  const main = all
    .filter((s) => s.key in PALETTE)
    .sort((a, b) => b.count - a.count || order(a.key) - order(b.key))
    .slice(0, MAIN_SPONSOR_LIMIT);
  const mainKeys = new Set(main.map((s) => s.key));
  const rest = all.filter((s) => !mainKeys.has(s.key));
  const otherCount = rest.reduce((n, s) => n + s.count, 0);
  return otherCount > 0 ? [...main, { key: OTHER_SPONSOR_KEY, name: "Other", count: otherCount }] : main;
}
