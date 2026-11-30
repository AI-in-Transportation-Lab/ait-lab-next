import type { ComponentType } from "react";
import { Hero as Hero3D } from "../hero";
import type { HeroKey } from "./choice";
import { DitherHero } from "./dither-hero";
import { FieldHero } from "./field-hero";
import { NetworkHero } from "./network-hero";
import { PointsHero } from "./points-hero";
import { NeuralHero } from "./neural-hero";
import { SignalHero } from "./signal-hero";

export { HERO_KEYS, HOME_HERO, type HeroKey } from "./choice";

/** Variant key to hero component. Each renders the page's one H1. */
export const HEROES: Record<HeroKey, ComponentType> = {
  neural: NeuralHero,
  network: NetworkHero,
  signal: SignalHero,
  field: FieldHero,
  dither: DitherHero,
  points: PointsHero,
  "3d": Hero3D,
};

/** Names for the preview index. */
export const HERO_NAMES: Record<HeroKey, { name: string; about: string }> = {
  neural: { name: "Neural network", about: "Signals travel from roadway inputs to crash risk; the pointer sets off nodes." },
  network: { name: "Road network", about: "An abstract corridor map with steady traffic; junctions light up near the pointer." },
  signal: { name: "Guide sign", about: "A gantry with a guide sign and a message board cycling through the research areas." },
  field: { name: "Traffic lanes", about: "Two carriageways where stop-and-go waves form; the pointer is a slow zone." },
  dither: { name: "Dithered intersection", about: "An aerial intersection in two-tone dither; the pointer resolves the grain, labels pin research areas to spots." },
  points: { name: "Point field", about: "A stack interchange drawn in points, like a LiDAR scan; the pointer pushes points aside." },
  "3d": { name: "3D highway", about: "The original scroll story down a night highway, in WebGL." },
};
