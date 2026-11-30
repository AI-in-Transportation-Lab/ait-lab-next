import type { ComponentType } from "react";
import { Hero as Hero3D } from "../hero";
import type { HeroKey } from "./choice";
import { DitherHero } from "./dither-hero";
import { NarrativeHero } from "./narrative-hero";
import { PlanHero } from "./plan-hero";
import { PointsHero } from "./points-hero";
import { SignalHero } from "./signal-hero";
import { WindshieldHero } from "./windshield-hero";
import { WordmarkHero } from "./wordmark-hero";

export { HERO_KEYS, HOME_HERO, type HeroKey } from "./choice";

/** Variant key to hero component. Each renders the page's one H1. */
export const HEROES: Record<HeroKey, ComponentType> = {
  points: PointsHero,
  dither: DitherHero,
  signal: SignalHero,
  windshield: WindshieldHero,
  narrative: NarrativeHero,
  wordmark: WordmarkHero,
  plan: PlanHero,
  "3d": Hero3D,
};

/** Names for the preview index and switcher. Each hero's author keeps its own entry current. */
export const HERO_NAMES: Record<HeroKey, { name: string; about: string }> = {
  points: { name: "Point field", about: "A stack interchange drawn in points, like a LiDAR scan; the pointer pushes points aside." },
  dither: { name: "Dithered intersection", about: "An aerial intersection in two-tone dither; the pointer resolves the grain, labels pin research areas to spots." },
  signal: { name: "Guide sign", about: "A gantry with a guide sign and a message board cycling through the research areas." },
  windshield: { name: "Windshield", about: "A night drive seen through the glass; rain, fog and light change a live risk readout." },
  narrative: { name: "Crash narrative", about: "A crash report types itself out while a text model tags what matters in it." },
  wordmark: { name: "Wordmark road", about: "The headline set huge, with traffic running along its letters." },
  plan: { name: "Plan to perspective", about: "A roadway plan drawing that tilts into 3D as you scroll and hands off to the page." },
  "3d": { name: "3D highway", about: "The original scroll story down a night highway, in WebGL." },
};
