/*
 * The vehicle fleet. Models are in public/models (see LICENSE.md), prepared offline: real dimensions in meters,
 * origin at the center of the footprint on the ground, front toward +z, and four material groups: body (paint,
 * tinted per car), glass, trim (tires, bumpers, trailer, with vertex colors) and lights (head, tail, blue).
 */

export type VehicleType = {
  id: string;
  url: string;
  /** Share of traffic. */
  w: number;
  heavy: boolean;
  /** Meters. */
  length: number;
  front: number;
  back: number;
  width: number;
  head: { x: number; y: number; z: number };
  tail: { x: number; y: number; z: number };
  /** Paint colors (sRGB hex) with weights. */
  paint: [string, number][];
};

const CAR_PAINT: [string, number][] = [
  ["#e8e9ec", 22],
  ["#b8bcc2", 16],
  ["#1a1b1e", 14],
  ["#3d4148", 14],
  ["#8c1b20", 7],
  ["#1f3b69", 8],
  ["#26402f", 3],
  ["#b6a688", 5],
  ["#5b1c25", 3],
];

const TRUCK_PAINT: [string, number][] = [
  ["#e8e9ec", 24],
  ["#b8bcc2", 10],
  ["#1a1b1e", 10],
  ["#8c1b20", 8],
  ["#1f3b69", 9],
  ["#2f4a37", 4],
  ["#8e5a24", 3],
];

export const VEHICLES: VehicleType[] = [
  { id: "sedan", url: "/models/sedan.glb", w: 0.3, heavy: false, length: 4.85, front: 2.42, back: -2.42, width: 1.85, head: { x: 0.72, y: 0.54, z: 2.37 }, tail: { x: 0.66, y: 0.79, z: -2.27 }, paint: CAR_PAINT },
  { id: "hatch", url: "/models/hatch.glb", w: 0.1, heavy: false, length: 4.45, front: 2.23, back: -2.23, width: 1.82, head: { x: 0.7, y: 0.63, z: 2.1 }, tail: { x: 0.66, y: 0.89, z: -1.99 }, paint: CAR_PAINT },
  { id: "suv", url: "/models/suv.glb", w: 0.28, heavy: false, length: 5.0, front: 2.5, back: -2.5, width: 2.0, head: { x: 0.77, y: 0.76, z: 2.37 }, tail: { x: 0.7, y: 1.06, z: -2.28 }, paint: CAR_PAINT },
  { id: "pickup", url: "/models/pickup.glb", w: 0.26, heavy: false, length: 5.9, front: 2.95, back: -2.95, width: 2.03, head: { x: 0.84, y: 1.05, z: 2.95 }, tail: { x: 0.82, y: 1.12, z: -2.95 }, paint: CAR_PAINT },
  { id: "police", url: "/models/police.glb", w: 0.012, heavy: false, length: 5.05, front: 2.52, back: -2.52, width: 1.9, head: { x: 0.74, y: 0.62, z: 2.33 }, tail: { x: 0.68, y: 1.24, z: -2.27 }, paint: [["#f4f4f4", 1]] },
  { id: "semi", url: "/models/semi.glb", w: 0.2, heavy: true, length: 18.76, front: 9.38, back: -9.38, width: 2.55, head: { x: 0.9, y: 0.74, z: 9.29 }, tail: { x: 1.07, y: 0.67, z: -9.31 }, paint: TRUCK_PAINT },
];
