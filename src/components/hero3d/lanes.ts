import type { LaneSpec } from "./traffic-sim";

/*
 * I-35 cross-section, meters. The road runs along z, the camera travels toward -z. The median barrier is at
 * x = 0. The carriageway toward -z (the camera's direction, northbound) is on +x, the oncoming one on -x.
 * Dimensions follow TxDOT freeway practice: 12 ft (3.66 m) lanes, 3 lanes each way, a 4 ft inside shoulder,
 * a 10 ft outside shoulder, then a grass ditch and a one-way frontage road with two lanes.
 */

/** Road extent along z, meters. The road runs from behind the start camera to well past the last gantry, beyond the fog. */
export const ROAD_Z0 = 130;
export const ROAD_Z1 = -1150;
/** Top surface of the asphalt. */
export const ROAD_TOP = 0;

export const LANE_W = 3.66;
export const MEDIAN_HALF = 0.3;
export const IN_SHOULDER = 1.22;
export const OUT_SHOULDER = 3.05;
/** Inner edge of the first lane, edge of the last lane and the outer pavement edge (right of way side), from the median. */
export const X_LANE0 = MEDIAN_HALF + IN_SHOULDER;
export const X_EDGE = X_LANE0 + 3 * LANE_W;
export const X_PAVE = X_EDGE + OUT_SHOULDER;

/** Frontage road: two one-way lanes, 28 to 35 m from the median, with a ditch between it and the main lanes. */
export const FRONT_LANE_W = 3.5;
export const FRONT_X0 = 27.6;
export const FRONT_X1 = FRONT_X0 + 2 * FRONT_LANE_W;
export const FRONT_CURB = FRONT_X1 + 0.9;

export const laneX = (i: number) => X_LANE0 + LANE_W * (i + 0.5);
export const frontX = (i: number) => FRONT_X0 + FRONT_LANE_W * (i + 0.5);

/** Median light poles (double arm), every 60 m. */
export const LAMP_Z = Array.from({ length: 18 }, (_, i) => 70 - i * 60);

/**
 * Lane centers and cruising speeds in m/s. Same direction as the camera (-z) and oncoming (+z). On each
 * carriageway the lane next to the median is the fast one, about 74 mph, and the outer lane about 64 and
 * carries most of the trucks. The frontage roads are 40 mph with light traffic.
 */
export const LANES: LaneSpec[] = [
  { x: laneX(0), dir: -1, speed: 33, truck: 0.08 },
  { x: laneX(1), dir: -1, speed: 29.5, truck: 0.7 },
  { x: laneX(2), dir: -1, speed: 26, truck: 1.9 },
  { x: -laneX(0), dir: 1, speed: 33, truck: 0.08 },
  { x: -laneX(1), dir: 1, speed: 29.5, truck: 0.7 },
  { x: -laneX(2), dir: 1, speed: 26, truck: 1.9 },
  { x: frontX(0), dir: -1, speed: 17, density: 0.28, truck: 0.15 },
  { x: frontX(1), dir: -1, speed: 16, density: 0.22, truck: 0.15 },
  { x: -frontX(0), dir: 1, speed: 17, density: 0.28, truck: 0.15 },
  { x: -frontX(1), dir: 1, speed: 16, density: 0.22, truck: 0.15 },
];
