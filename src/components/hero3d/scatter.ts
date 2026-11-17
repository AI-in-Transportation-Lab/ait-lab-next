import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { fbm, smooth } from "./noise";
import { CUT_RISE, terrainHeight } from "./terrain";
import { FRONT_CURB, ROAD_Z0, ROAD_Z1 } from "./lanes";
import { mulberry32 } from "./traffic-sim";
import { KEEP } from "./layout";

export type Keep = { x0: number; x1: number; z0: number; z1: number };

/** Rectangles (x, z in meters) where nothing natural grows: buildings, lots, the overpass. */
export const KEEP_OUT: Keep[] = KEEP;

export type Scatter = {
  oakTwisted: Matrix4[];
  oakRound: Matrix4[];
  cedarA: Matrix4[];
  cedarB: Matrix4[];
  scrub: Matrix4[];
  rockLarge: Matrix4[];
  rockMedium: Matrix4[];
  /** Trunk positions, used for soft shadow blobs: x, z, radius. */
  blobs: [number, number, number][];
};

const q = new Quaternion();
const e = new Euler();
function mat(x: number, y: number, z: number, yaw: number, sx: number, sy: number, tilt = 0) {
  e.set(tilt, yaw, 0);
  q.setFromEuler(e);
  return new Matrix4().compose(new Vector3(x, y, z), q, new Vector3(sx, sy, sx));
}

function blocked(x: number, z: number, pad: number) {
  for (const k of KEEP_OUT) if (x > k.x0 - pad && x < k.x1 + pad && z > k.z0 - pad && z < k.z1 + pad) return true;
  return false;
}

/**
 * Natural scatter: live oaks and Ashe juniper in clumps (a noise field decides where), scrub along the
 * ditches, limestone rocks at the base of the cut. Deterministic.
 */
export function makeScatter(small: boolean): Scatter {
  const rnd = mulberry32(77);
  const out: Scatter = { oakTwisted: [], oakRound: [], cedarA: [], cedarB: [], scrub: [], rockLarge: [], rockMedium: [], blobs: [] };
  const zA = ROAD_Z0 + 20;
  const zB = -820;
  const scale = small ? 0.6 : 1;
  const tryPlace = (n: number, sMin: number, sMax: number, fn: (x: number, y: number, z: number, c: number) => boolean) => {
    let placed = 0;
    for (let i = 0; i < n * 30 && placed < n; i++) {
      const side = rnd() < 0.5 ? -1 : 1;
      const s = sMin + (sMax - sMin) * Math.pow(rnd(), 1.6);
      const x = side * s;
      const z = zA + (zB - zA) * rnd();
      const c = fbm(x * 0.018, z * 0.018, 3, 55);
      if (c < 0.5 + rnd() * 0.12) continue;
      if (blocked(x, z, 4)) continue;
      const y = terrainHeight(x, z);
      if (fn(x, y, z, c)) placed++;
    }
  };
  tryPlace(Math.round(34 * scale), 40, 330, (x, y, z) => {
    const yaw = rnd() * 6.28;
    const k = 0.8 + rnd() * 0.5;
    out.oakTwisted.push(mat(x, y - 0.05, z, yaw, k * 1.35, k, (rnd() - 0.5) * 0.06));
    out.blobs.push([x, z, 5.5 * k]);
    return true;
  });
  tryPlace(Math.round(30 * scale), 40, 330, (x, y, z) => {
    const k = 0.8 + rnd() * 0.5;
    out.oakRound.push(mat(x, y - 0.05, z, rnd() * 6.28, k * 1.7, k));
    out.blobs.push([x, z, 5 * k]);
    return true;
  });
  tryPlace(Math.round(90 * scale), 38, 330, (x, y, z, c) => {
    const k = 0.7 + rnd() * 0.7 + (c - 0.5);
    const list = rnd() < 0.5 ? out.cedarA : out.cedarB;
    list.push(mat(x, y - 0.05, z, rnd() * 6.28, k * 0.85, k));
    out.blobs.push([x, z, 2.4 * k]);
    // a smaller neighbour: cedar grows in thickets
    if (rnd() < 0.6) {
      const kk = k * (0.55 + rnd() * 0.3);
      const nx = x + (rnd() - 0.5) * 5;
      const nz = z + (rnd() - 0.5) * 5;
      (rnd() < 0.5 ? out.cedarA : out.cedarB).push(mat(nx, terrainHeight(nx, nz) - 0.05, nz, rnd() * 6.28, kk * 0.85, kk));
    }
    return true;
  });
  // scrub and brush: ditch banks, fence lines and thickets
  for (let i = 0; i < Math.round(130 * scale); i++) {
    const side = rnd() < 0.5 ? -1 : 1;
    const inDitch = rnd() < 0.35;
    const s = inDitch ? 17 + rnd() * 7 : 38 + rnd() * 150;
    const x = side * s;
    const z = zA + (zB - zA) * rnd();
    if (blocked(x, z, 2)) continue;
    const k = 0.8 + rnd() * 0.9;
    out.scrub.push(mat(x, terrainHeight(x, z) - 0.04, z, rnd() * 6.28, k * 1.2, k));
  }
  // limestone: boulders along the foot of the cut and scattered on the plain
  for (let i = 0; i < Math.round(46 * scale); i++) {
    const west = rnd() < 0.75;
    const z = west && rnd() < 0.7 ? -150 - rnd() * 180 : zA + (zB - zA) * rnd();
    const s = west && z < -150 && z > -330 ? FRONT_CURB + 2.5 + rnd() * 14 : 40 + rnd() * 200;
    const x = (west ? -1 : 1) * s;
    if (blocked(x, z, 2)) continue;
    const k = 0.7 + rnd() * 1.1;
    const y = terrainHeight(x, z);
    (rnd() < 0.55 ? out.rockLarge : out.rockMedium).push(mat(x, y - 0.12, z, rnd() * 6.28, k, k * (0.7 + rnd() * 0.5), (rnd() - 0.5) * 0.2));
  }
  void smooth;
  void CUT_RISE;
  void ROAD_Z1;
  return out;
}
