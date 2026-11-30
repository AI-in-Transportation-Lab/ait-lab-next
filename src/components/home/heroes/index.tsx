import type { ComponentType } from "react";
import { Hero as Hero3D } from "../hero";
import type { HeroKey } from "./choice";
import { DitherHero } from "./dither-hero";
import { AsciiHero } from "./ascii-hero";
import { PointsHero } from "./points-hero";
import { SurveyHero } from "./survey-hero";

export { DEFAULT_HERO, HERO_KEYS, SWITCHABLE_HEROES, type HeroKey } from "./choice";

/** Variant key to hero component. Each renders the page's one H1. */
export const HEROES: Record<HeroKey, ComponentType> = {
  points: PointsHero,
  dither: DitherHero,
  survey: SurveyHero,
  ascii: AsciiHero,
  "3d": Hero3D,
};

/** The name the hero switcher shows for each hero. */
export const HERO_NAMES: Record<HeroKey, { name: string }> = {
  dither: { name: "Intersection" },
  points: { name: "Interchange" },
  survey: { name: "Survey" },
  ascii: { name: "Camera" },
  "3d": { name: "Highway" },
};
