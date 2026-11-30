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

/**
 * What the switcher shows for each hero: a short name, and how to play with it with a mouse (`hint`) and
 * on a touch screen (`tapHint`).
 */
export const HERO_NAMES: Record<HeroKey, { name: string; hint: string; tapHint: string }> = {
  dither: {
    name: "Intersection",
    hint: "Move your pointer over the image to sharpen it.",
    tapHint: "Tap the image to sharpen it.",
  },
  points: {
    name: "Interchange",
    hint: "Push the points with your pointer. Click to send a ripple.",
    tapHint: "Tap the points to send a ripple.",
  },
  survey: {
    name: "Survey",
    hint: "Point at the road to read its distance. Click to start a scan.",
    tapHint: "Tap the road to start a scan.",
  },
  ascii: {
    name: "Camera",
    hint: "Point at a car to see what the model detects. Click to pause.",
    tapHint: "Tap a car to see what the model detects.",
  },
  "3d": {
    name: "Highway",
    hint: "Scroll to drive down the highway.",
    tapHint: "Scroll to drive down the highway.",
  },
};
