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
  points: { name: "Point field", about: "The road ahead: a stack interchange in points that thins into the page; the pointer pushes points aside." },
  dither: { name: "Dithered intersection", about: "A poster: an aerial plan in two-tone dither over a giant title; the road runs on into the page." },
  signal: { name: "Sign bridge", about: "A full-width freeway gantry: the headline is the guide sign, a message board steps through the research areas, and the road beneath runs into the page." },
  windshield: { name: "Windshield", about: "The road through a rainy windshield; the pointer wipes the glass, and weather and light switches show what the safety models weigh." },
  narrative: { name: "Crash narrative", about: "A crash report types itself out while a text model tags what matters in it." },
  wordmark: { name: "Wordmark road", about: "The headline set huge as a road network; click a letter to set out a work zone and watch traffic queue and merge." },
  plan: { name: "Plan to perspective", about: "A corridor plan sheet that tilts into 3D as you scroll, then settles flat with its four lanes labelled as the four research thrusts." },
  "3d": { name: "3D highway", about: "The original scroll story down a night highway, in WebGL." },
};
