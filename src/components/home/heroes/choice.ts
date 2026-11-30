/** Every home hero that can be shown. "3d" is the original night-highway scene in `../hero.tsx`. */
export const HERO_KEYS = ["neural", "network", "signal", "field", "dither", "points", "3d"] as const;
export type HeroKey = (typeof HERO_KEYS)[number];

/**
 * The hero on the home page. To roll back to the original 3D highway, set this to "3d".
 * Compare them all at /hero-preview.
 */
export const HOME_HERO: HeroKey = "neural";
