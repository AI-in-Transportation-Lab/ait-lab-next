import type { Keep } from "./scatter";

/*
 * Roadside layout, x signed (east positive, the camera's right), z along the road. Low simple massing:
 * what you see at highway speed along a Texas frontage road, with no real brands.
 */

export type Building = {
  /** Center and footprint (x across, z along), height, wall and roof colors. */
  x: number;
  z: number;
  bx: number;
  bz: number;
  h: number;
  wall: string;
  roof: string;
  /** Storefront glass on the face toward the frontage road. */
  glass?: boolean;
  /** Pole sign or none. */
  sign?: boolean;
};

export type Canopy = { x: number; z: number; w: number; d: number };
export type Billboard = { x: number; z: number; face: string; trim: string };

const STUCCO = "#c8b896";
const LIME = "#c2b793";
const METAL = "#8f969c";
const BRICK = "#8c5d49";
const WHITE = "#d9d8d1";
const SAND = "#bda985";
const ROOF = "#5a5c60";
const ROOF_L = "#a9a79f";

export const BUILDINGS: Building[] = [
  { x: 66, z: -38, bx: 26, bz: 44, h: 6.2, wall: STUCCO, roof: ROOF_L, glass: true, sign: true },
  { x: 74, z: -105, bx: 46, bz: 78, h: 10.5, wall: METAL, roof: ROOF, glass: true },
  { x: 58, z: -178, bx: 14, bz: 22, h: 4.8, wall: BRICK, roof: ROOF, glass: true, sign: true },
  { x: 62, z: -246, bx: 16, bz: 44, h: 8.2, wall: WHITE, roof: ROOF_L, glass: true },
  { x: 66, z: -320, bx: 30, bz: 26, h: 7.0, wall: SAND, roof: ROOF, glass: true },
  { x: 60, z: -400, bx: 22, bz: 54, h: 6.0, wall: LIME, roof: ROOF_L, glass: true, sign: true },
  { x: -64, z: 30, bx: 26, bz: 52, h: 8.0, wall: METAL, roof: ROOF },
  { x: -58, z: -92, bx: 18, bz: 30, h: 5.2, wall: STUCCO, roof: ROOF_L, glass: true, sign: true },
  { x: -66, z: -380, bx: 34, bz: 50, h: 8.8, wall: WHITE, roof: ROOF, glass: true },
  { x: -60, z: -470, bx: 20, bz: 36, h: 5.5, wall: BRICK, roof: ROOF_L, glass: true },
];

export const CANOPIES: Canopy[] = [
  { x: 51, z: 12, w: 11, d: 16 },
  { x: -51, z: -50, w: 11, d: 16 },
  { x: 51, z: -452, w: 11, d: 16 },
];

export const BILLBOARDS: Billboard[] = [
  { x: 47, z: -72, face: "#d8dbd6", trim: "#2c5d8a" },
  { x: 49, z: -276, face: "#cfc7b2", trim: "#8a3b2c" },
  { x: -49, z: -128, face: "#c9d3d9", trim: "#2f6b57" },
  { x: 48, z: -520, face: "#d8dbd6", trim: "#b7842c" },
];

/** The cross-road overpass. Deck and ramps run along x; it stands at z = OVP.z. */
export const OVP = { z: -192, deckY: 8.7, width: 13, abut: 45, rampEnd: 196, pier: 17.6 };

export const KEEP: Keep[] = [
  ...BUILDINGS.map((b) => ({ x0: b.x - b.bx / 2 - 3, x1: b.x + b.bx / 2 + 3, z0: b.z - b.bz / 2 - 3, z1: b.z + b.bz / 2 + 3 })),
  ...CANOPIES.map((c) => ({ x0: c.x - c.w / 2 - 6, x1: c.x + c.w / 2 + 14, z0: c.z - c.d / 2 - 4, z1: c.z + c.d / 2 + 4 })),
  ...BILLBOARDS.map((b) => ({ x0: b.x - 4, x1: b.x + 4, z0: b.z - 9, z1: b.z + 9 })),
  { x0: -OVP.rampEnd - 20, x1: OVP.rampEnd + 20, z0: OVP.z - 22, z1: OVP.z + 22 },
];
