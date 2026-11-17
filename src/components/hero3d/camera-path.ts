/*
 * Camera path. The camera rides along z (the road runs along -z) at a fixed lateral offset and height,
 * above the right-hand carriageway, 40 m before each gantry at the story chapters.
 */

/** z of each overhead sign gantry, meters. */
export const GANTRY_Z = [25, -105, -235, -365];

/** Camera waypoints along the highway, one per story chapter, 40 m before each gantry. */
export const CAM_Z = GANTRY_Z.map((z) => z + 40);
export const CAM_X = 5.4;
export const CAM_Y = 4.75;

/** Progress 0..1 to a position on the road. Eased within each leg so the camera lingers at each chapter. */
export function cameraZ(p: number) {
  const f = Math.min(Math.max(p, 0), 1) * (CAM_Z.length - 1);
  const i = Math.min(CAM_Z.length - 2, Math.floor(f));
  const t = f - i;
  const e = 0.35 * t + 0.65 * t * t * (3 - 2 * t);
  return CAM_Z[i] + (CAM_Z[i + 1] - CAM_Z[i]) * e;
}
