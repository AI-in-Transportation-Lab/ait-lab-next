import { BufferAttribute, BufferGeometry, Color } from "three";
import { FRONT_CURB, FRONT_X0, FRONT_X1, ROAD_Z0, ROAD_Z1, X_PAVE } from "./lanes";
import { fbm, smooth } from "./noise";

/*
 * Ground around the interstate, a Texas Hill Country edge near San Marcos. Seen from the camera looking
 * north: the Balcones Escarpment (hills) to the west (left), flatter prairie to the east (right). Cross
 * section from the outside shoulder: foreslope, grass ditch, back slope, frontage road, a flat strip for
 * driveways and lots, then rolling grass. A limestone cut rises behind the left frontage road.
 */

export const DITCH_BOTTOM = -1.15;
/** Along z extent of the limestone cut on the west side. */
export const CUT = { z0: -150, z1: -330 };
export const CUT_RISE = 9;

/** Height of the ground beside the road. `x` is signed (west negative), `s` is |x|. */
export function terrainHeight(x: number, z: number): number {
  const s = Math.abs(x);
  const west = x < 0;
  let h: number;
  if (s < X_PAVE + 0.5) h = -0.03;
  else if (s < 20.4) h = -0.05 + (DITCH_BOTTOM + 0.05) * smooth(X_PAVE + 0.5, 20.4, s);
  else if (s < 21.8) h = DITCH_BOTTOM;
  else if (s < FRONT_X0 - 1.3) h = DITCH_BOTTOM + (-0.05 - DITCH_BOTTOM) * smooth(21.8, FRONT_X0 - 1.3, s);
  else if (s < FRONT_CURB + 1.2) h = -0.04;
  else if (s < 46) h = 0.03;
  else {
    const lowRoll = (fbm(x * 0.011, z * 0.011, 4, 3) - 0.5) * 2;
    const farRoll = (fbm(x * 0.0035, z * 0.0035, 4, 9) - 0.5) * 2;
    const a1 = smooth(46, 170, s) * 5.5;
    const a2 = smooth(170, 650, s) * (west ? 34 : 16);
    h = 0.03 + (lowRoll + 0.5) * a1 + (farRoll + 0.6) * a2;
    if (west) {
      // Balcones Escarpment: a rising ridge on the horizon
      const ridge = smooth(260, 760, s) * (70 + 50 * fbm(z * 0.0042, 5, 3, 21));
      h += ridge;
    }
  }
  if (west) {
    // limestone cut
    const win = smooth(CUT.z1 - 20, CUT.z1 + 30, z) * (1 - smooth(CUT.z0 - 30, CUT.z0 + 20, z)); // 0..1, z is negative toward the cut
    const face = smooth(FRONT_CURB + 3, FRONT_CURB + 15, s);
    h += win * face * CUT_RISE * (0.8 + 0.4 * fbm(z * 0.05, s * 0.05, 2, 5));
  }
  return h;
}

const S_NODES = [X_PAVE - 0.1, 16.1, 18.2, 20.4, 21.8, 24, FRONT_X0 - 1.3, FRONT_X0 - 0.2, FRONT_X1 + 0.2, FRONT_CURB + 0.1, FRONT_CURB + 1.2, 38, 40, 43, 46, 50, 56, 63, 71, 80, 91, 104, 120, 140, 165, 195, 230, 270, 320, 380, 450, 530, 620, 720, 840];

const cLimestone = new Color("#b9ad92");
const cDirt = new Color("#9d8a63");
const cGrassA = new Color("#8c8a52");
const cGrassB = new Color("#6b7a40");
const cDry = new Color("#a79a63");
const cTmp = new Color();

/** Linear vertex color of the ground at a point. */
export function terrainColor(x: number, z: number, h: number, out: Color): Color {
  const s = Math.abs(x);
  const n = fbm(x * 0.06, z * 0.06, 3, 31);
  const m = fbm(x * 0.013, z * 0.013, 3, 37);
  out.copy(cGrassA).lerp(cGrassB, smooth(0.35, 0.7, m));
  out.lerp(cDry, smooth(0.5, 0.85, n) * 0.55);
  out.multiplyScalar(0.82 + n * 0.36);
  // bare caliche at the shoulder edge and along the ditch
  if (s < 17.2) out.lerp(cDirt, 0.8 * (1 - smooth(X_PAVE, 17.2, s)));
  if (s > 21 && s < 25) out.multiplyScalar(0.96);
  // lots and driveways beside the frontage road
  if (s > FRONT_CURB && s < 46) out.lerp(cTmp.set("#8d8a7c"), 0.35);
  // the limestone cut: banded rock face
  if (x < 0 && h > 1.2) {
    const face = smooth(1.2, 3.5, h);
    const band = 0.5 + 0.5 * Math.sin(h * 3.4 + fbm(z * 0.1, h * 0.4, 2, 41) * 5);
    cTmp.copy(cLimestone).multiplyScalar(0.8 + band * 0.25);
    const steep = smooth(FRONT_CURB + 2, FRONT_CURB + 16, s) * (1 - smooth(FRONT_CURB + 16, FRONT_CURB + 40, s));
    const inCut = smooth(CUT.z1 - 8, CUT.z1 + 20, z) * (1 - smooth(CUT.z0 - 20, CUT.z0 + 8, z));
    out.lerp(cTmp, face * steep * inCut);
  }
  return out;
}

/** The ground mesh. Both sides, rows every 8 m near, coarser far. UV repeats every 14 m. */
export function buildTerrain(): BufferGeometry {
  const zs: number[] = [];
  for (let z = ROAD_Z0 + 40; z > -800; z -= 8) zs.push(z);
  for (let z = -800; z > ROAD_Z1 - 200; z -= 24) zs.push(z);
  const xs: number[] = [];
  for (let i = S_NODES.length - 1; i >= 0; i--) xs.push(-S_NODES[i]);
  for (let i = 0; i < S_NODES.length; i++) xs.push(S_NODES[i]);
  // the strip under the road (|x| < X_PAVE) is left out; the road mesh covers it. Add the gap as one quad row each side.
  const cols = xs.length;
  const pos = new Float32Array(zs.length * cols * 3);
  const col = new Float32Array(zs.length * cols * 3);
  const uv = new Float32Array(zs.length * cols * 2);
  const c = new Color();
  zs.forEach((z, r) => {
    xs.forEach((x, k) => {
      const i = r * cols + k;
      const h = terrainHeight(x, z);
      pos[i * 3] = x;
      pos[i * 3 + 1] = h;
      pos[i * 3 + 2] = z;
      terrainColor(x, z, h, c);
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
      uv[i * 2] = x / 14;
      uv[i * 2 + 1] = z / 14;
    });
  });
  const idx: number[] = [];
  const mid = S_NODES.length; // index of the first positive column; columns mid-1 and mid straddle the road
  for (let r = 0; r < zs.length - 1; r++) {
    for (let k = 0; k < cols - 1; k++) {
      if (k === mid - 1) continue; // under the road
      const a = r * cols + k;
      const b = a + 1;
      const d = a + cols;
      const e = d + 1;
      idx.push(a, b, d, b, e, d);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setAttribute("color", new BufferAttribute(col, 3));
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
