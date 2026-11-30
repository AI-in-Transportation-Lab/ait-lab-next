/** Every home hero that can be shown. "3d" is the original night-highway scene in `../hero.tsx`. */
export const HERO_KEYS = ["points", "dither", "signal", "windshield", "narrative", "wordmark", "plan", "3d"] as const;
export type HeroKey = (typeof HERO_KEYS)[number];

/**
 * The hero on the home page. "3d" is the original night highway, which is what the live site shows.
 * Compare them all at /hero-preview.
 */
export const HOME_HERO: HeroKey = "3d";
