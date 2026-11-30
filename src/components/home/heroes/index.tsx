import type { ComponentType } from "react";
import { Hero as Hero3D } from "../hero";
import type { HeroKey } from "./choice";
import { DitherHero } from "./dither-hero";
import { AsciiHero } from "./ascii-hero";
import { PointsHero } from "./points-hero";
import { SurveyHero } from "./survey-hero";
import { TerrainHero } from "./terrain-hero";

export { HERO_KEYS, HOME_HERO, type HeroKey } from "./choice";

/** Variant key to hero component. Each renders the page's one H1. */
export const HEROES: Record<HeroKey, ComponentType> = {
  points: PointsHero,
  dither: DitherHero,
  survey: SurveyHero,
  terrain: TerrainHero,
  ascii: AsciiHero,
  "3d": Hero3D,
};

/** Names for the preview index and switcher. Each hero's author keeps its own entry current. */
export const HERO_NAMES: Record<HeroKey, { name: string; about: string }> = {
  points: { name: "Point field", about: "The road ahead: a stack interchange in points that thins into the page; the pointer pushes points aside." },
  dither: { name: "Dithered intersection", about: "A poster: an aerial plan in two-tone dither over a giant title; the road runs on into the page." },
  survey: { name: "Survey pass", about: "An interchange at blue hour and its depth map; a scan plane sweeps near to far in contour lines and leaves a halftone." },
  terrain: { name: "Risk terrain", about: "A road map over an illustrative surface drawn only in contours; scroll tilts it into relief, the pointer probes it." },
  ascii: { name: "ASCII camera", about: "A simulated traffic camera drawn in mono characters; the pointer is a lens that shows detections with track ids and speeds." },
  "3d": { name: "3D highway", about: "The original scroll story down a night highway, in WebGL." },
};
