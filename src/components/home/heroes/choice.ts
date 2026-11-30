/** Every home hero in the code. "3d" is the original night-highway scene in `../hero.tsx`. */
export const HERO_KEYS = ["dither", "points", "survey", "ascii", "3d"] as const;
export type HeroKey = (typeof HERO_KEYS)[number];

/**
 * The heroes visitors can switch between on the home page, in switcher order. "3d" stays in the code but is
 * not offered or mounted; add it here to bring it back.
 */
export const SWITCHABLE_HEROES: readonly HeroKey[] = ["dither", "points", "survey", "ascii"];

/** The hero the home page opens on. */
export const DEFAULT_HERO: HeroKey = "dither";

/** Fired on window when the visitor switches heroes, so the nav can watch the new hero section. */
export const HERO_CHANGE_EVENT = "ait:hero-change";
