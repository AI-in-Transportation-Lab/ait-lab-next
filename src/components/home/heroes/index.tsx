import type { ComponentType } from "react";
import { Hero as Hero3D } from "../hero";
import type { HeroKey } from "./choice";
import { DitherHero } from "./dither-hero";
import { AsciiHero } from "./ascii-hero";
import { PointsHero } from "./points-hero";
import { SpacetimeHero } from "./spacetime-hero";
import { SurveyHero } from "./survey-hero";
import { TerrainHero } from "./terrain-hero";

export { HERO_KEYS, HOME_HERO, type HeroKey } from "./choice";

/** Variant key to hero component. Each renders the page's one H1. */
export const HEROES: Record<HeroKey, ComponentType> = {
  points: PointsHero,
  dither: DitherHero,
  survey: SurveyHero,
  terrain: TerrainHero,
  spacetime: SpacetimeHero,
  ascii: AsciiHero,
  "3d": Hero3D,
};

/** Names for the preview index and switcher. Each hero's author keeps its own entry current. */
export const HERO_NAMES: Record<HeroKey, { name: string; about: string }> = {
  points: { name: "Point field", about: "The road ahead: a stack interchange in points that thins into the page; the pointer pushes points aside." },
  dither: { name: "Dithered intersection", about: "A poster: an aerial plan in two-tone dither over a giant title; the road runs on into the page." },
  survey: { name: "Survey pass", about: "A night photo with real depth; a scan plane sweeps through it, leaving contour lines and halftone." },
  terrain: { name: "Risk terrain", about: "A road network over a surface drawn only in contours; scroll tilts it into relief." },
  spacetime: { name: "Space-time diagram", about: "Vehicle trajectories drawn live; shockwaves form, and a click starts one." },
  ascii: { name: "ASCII camera", about: "A traffic camera feed rendered in mono glyphs; the pointer is a lens that shows what the model sees." },
  "3d": { name: "3D highway", about: "The original scroll story down a night highway, in WebGL." },
};
