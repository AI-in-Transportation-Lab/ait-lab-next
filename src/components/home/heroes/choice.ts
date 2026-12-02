/** Every home hero in the code. "3d" is the original night-highway scene in `../hero.tsx`. */
export const HERO_KEYS = ["dither", "points", "survey", "ascii", "3d"] as const;
export type HeroKey = (typeof HERO_KEYS)[number];

/**
 * The heroes visitors can switch between on the home page, in switcher order. "3d" stays in the code but is
 * not offered or mounted; add it here to bring it back.
 */
export const SWITCHABLE_HEROES: readonly HeroKey[] = ["dither", "points", "survey", "ascii"];

/** The hero the home page opens on for a first visit (and without JavaScript). */
export const DEFAULT_HERO: HeroKey = "dither";

/** localStorage key that remembers the hero a visitor picked, so their next visit opens on it. */
export const HERO_STORAGE_KEY = "ait-hero";

/** localStorage key set once the visitor has seen the "Change the view" tip, so it shows on the first visit only. */
export const HERO_TOUR_KEY = "ait-hero-tour";

/**
 * Runs before the hero's HTML is parsed. If the visitor saved a hero other than the default, it marks <html> so
 * the static default stays hidden until the picker shows the saved one, instead of flashing first.
 */
export const HERO_RESTORE_SCRIPT = `try{var h=localStorage.getItem(${JSON.stringify(HERO_STORAGE_KEY)});if(h&&h!==${JSON.stringify(
  DEFAULT_HERO,
)}&&${JSON.stringify(SWITCHABLE_HEROES)}.indexOf(h)>-1)document.documentElement.setAttribute("data-hero-wait","")}catch(e){}`;

/** Fired on window when the visitor switches heroes, so the nav can watch the new hero section. */
export const HERO_CHANGE_EVENT = "ait:hero-change";
