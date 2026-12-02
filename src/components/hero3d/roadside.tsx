"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, Vector3 } from "three";
import { applyBend } from "./bend";
import { mix, useDay } from "./day";
import { Builder } from "./builder";
import { BILLBOARDS, BUILDINGS, CANOPIES, OVP } from "./layout";
import { FRONT_CURB, ROAD_Z0, ROAD_Z1, X_PAVE } from "./lanes";
import { terrainHeight } from "./terrain";

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** Buildings, canopies, billboards, utility lines, fences. Returns solid, glow (night windows and lights) and sign geometry. */
function buildRoadside() {
  const solid = new Builder();
  const glow = new Builder();
  const signs = new Builder();

  for (const b of BUILDINGS) {
    const y0 = terrainHeight(b.x, b.z);
    solid.box(b.x, y0 + b.h / 2, b.z, b.bx, b.h, b.bz, b.wall);
    solid.box(b.x, y0 + b.h + 0.25, b.z, b.bx + 0.5, 0.5, b.bz + 0.5, b.roof); // parapet and roof
    // rooftop units
    solid.box(b.x + b.bx * 0.15, y0 + b.h + 0.9, b.z + b.bz * 0.1, 3, 0.9, 2.2, "#8a8d90");
    if (b.glass) {
      const fx = b.x * (1 - (b.bx / 2 + 0.06) / Math.abs(b.x)); // toward the road
      const side = b.x > 0 ? -1 : 1;
      const w = b.bz * 0.7;
      solid.box(b.x + side * (b.bx / 2 + 0.03), y0 + 1.9, b.z, 0.12, 2.4, w, "#2b3a46");
      glow.box(b.x + side * (b.bx / 2 + 0.07), y0 + 1.9, b.z, 0.06, 2.0, w * 0.96, "#ffd9a0");
      void fx;
    }
    if (b.sign) {
      const sx = b.x + (b.x > 0 ? -1 : 1) * (b.bx / 2 + 7);
      solid.box(sx, y0 + 4.4, b.z + b.bz * 0.3, 0.45, 8.8, 0.45, "#7a7d80");
      signs.box(sx, y0 + 9.4, b.z + b.bz * 0.3, 0.5, 2.4, 4.4, "#d9d6c8");
      glow.box(sx + (b.x > 0 ? -0.3 : 0.3), y0 + 9.4, b.z + b.bz * 0.3, 0.06, 0.6, 3.4, "#c9442f");
    }
  }

  // gas station canopies: four columns, a flat slab, bright underside, pumps and a small kiosk
  for (const c of CANOPIES) {
    const y0 = terrainHeight(c.x, c.z);
    const side = c.x > 0 ? 1 : -1;
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) solid.box(c.x + dx * (c.w / 2 - 0.9), y0 + 2.6, c.z + dz * (c.d / 2 - 1.2), 0.55, 5.2, 0.55, "#c6c7c4");
    solid.box(c.x, y0 + 5.35, c.z, c.w, 0.85, c.d, "#e4e4e0");
    solid.box(c.x, y0 + 5.35, c.z, c.w + 0.12, 0.28, c.d + 0.12, "#2f5d8f");
    glow.box(c.x, y0 + 4.9, c.z, c.w - 0.8, 0.05, c.d - 1.0, "#fff1d6");
    for (const dz of [-3, 3]) solid.box(c.x, y0 + 0.8, c.z + dz, 4.4, 1.6, 0.9, "#b9bbbd");
    solid.box(c.x + side * (c.w / 2 + 6), y0 + 1.8, c.z, 6, 3.6, 8, "#d8d6cc");
    solid.box(c.x + side * (c.w / 2 + 6), y0 + 3.75, c.z, 6.4, 0.3, 8.4, "#5e6064");
    glow.box(c.x + side * (c.w / 2 + 6) - side * 3.06, y0 + 1.8, c.z, 0.06, 1.6, 6, "#ffd9a0");
  }

  // billboards: a monopole and a 48 x 14 ft face turned toward southbound-to-northbound traffic
  for (const b of BILLBOARDS) {
    const y0 = terrainHeight(b.x, b.z);
    solid.cyl(b.x, y0 - 0.2, y0 + 13.4, b.z, 0.55, "#8b8e90", 12);
    solid.box(b.x, y0 + 13.4, b.z, 1.4, 0.4, 1.4, "#8b8e90");
    solid.box(b.x, y0 + 13.8, b.z + 0.3, 15.4, 5.0, 0.35, "#6f7376"); // frame
    signs.box(b.x, y0 + 13.8, b.z + 0.55, 14.6, 4.3, 0.1, b.face);
    signs.box(b.x, y0 + 13.8 - 1.0, b.z + 0.62, 9.5, 0.6, 0.06, b.trim);
    signs.box(b.x - 3.5, y0 + 13.8 + 0.6, b.z + 0.62, 4.2, 1.2, 0.06, b.trim);
    solid.box(b.x, y0 + 11.2, b.z + 0.1, 15.4, 0.12, 0.8, "#6f7376"); // catwalk
  }

  // utility poles and lines along the outer edge of the frontage road
  const sPole = FRONT_CURB + 3.4;
  for (const sx of [1, -1]) {
    const zs: number[] = [];
    for (let z = ROAD_Z0 + 20; z > ROAD_Z1 + 40; z -= 52) zs.push(z + (sx > 0 ? 0 : 17));
    zs.forEach((z, i) => {
      const x = sx * sPole;
      const y0 = terrainHeight(x, z);
      solid.box(x, y0 + 5.6, z, 0.3, 11.2, 0.3, "#5b4a3a");
      solid.box(x, y0 + 10.5, z, 2.6, 0.14, 0.16, "#4c3d30");
      if (i > 0) {
        const zp = zs[i - 1];
        const yp = terrainHeight(x, zp);
        for (const o of [-1.1, 0, 1.1]) {
          const N = 6;
          let prev = V(x + o, yp + 10.55, zp);
          for (let k = 1; k <= N; k++) {
            const t = k / N;
            const sag = Math.sin(t * Math.PI) * 0.9;
            const cur = V(x + o, yp + 10.55 + (y0 - yp) * t - sag, zp + (z - zp) * t);
            solid.bar(prev, cur, 0.05, "#2a2a2c");
            prev = cur;
          }
        }
      }
    });
  }

  // barbed wire fence on the right-of-way line: T posts every 5 m and three strands
  const sFence = FRONT_CURB + 8.6;
  for (const sx of [1, -1]) {
    let prev: [number, number] | null = null;
    for (let z = ROAD_Z0; z > ROAD_Z1 + 60; z -= 5) {
      if (Math.abs(z - OVP.z) < 16) {
        prev = null;
        continue;
      }
      const x = sx * sFence;
      const y0 = terrainHeight(x, z);
      solid.box(x, y0 + 0.65, z, 0.06, 1.3, 0.06, "#7d8083");
      if (prev) {
        for (const h of [0.45, 0.8, 1.2]) solid.bar(V(x, prev[1] + h, prev[0]), V(x, y0 + h, z), 0.03, "#55575a");
      }
      prev = [z, y0];
    }
  }
  return { solid: solid.toGeometry(), glow: glow.toGeometry(), signs: signs.toGeometry() };
}

/** The cross-road overpass: concrete girders and deck, round column bents, rails, ramps on embankments. */
function buildOverpass() {
  const b = new Builder();
  const { z: oz, deckY: dy, width: W, abut, rampEnd, pier } = OVP;
  const CONC = "#b6b3ab";
  const DARK = "#8f8c85";
  const girderDepth = 1.55;
  const slab = 0.36;
  const under = dy - slab - girderDepth;
  // deck slab and girders across the span
  b.box(0, dy - slab / 2, oz, abut * 2, slab, W, CONC);
  const gz = [-5, -3, -1, 1, 3, 5].map((v) => (v * W) / 12);
  for (const z of gz) b.box(0, dy - slab - girderDepth / 2, oz + z, abut * 2, girderDepth, 0.5, DARK);
  // diaphragms
  for (const x of [-pier, pier]) b.box(x, under + 0.6, oz, 0.5, 1.1, W - 0.6, DARK);
  // bents: a cap beam and three round columns on each side of the interstate
  for (const sx of [-1, 1]) {
    const x = sx * pier;
    b.box(x, under - 0.55, oz, 1.5, 1.1, W - 1.2, CONC);
    for (const z of [-4.2, 0, 4.2]) b.cyl(x, terrainHeight(x, oz + z) - 0.6, under - 1.1, oz + z, 0.62, CONC, 12);
  }
  // sloped abutment paving at each end
  for (const sx of [-1, 1]) {
    const x0 = sx * abut;
    const x1 = sx * (abut - 8.8);
    const yb = under;
    const hz = W / 2 + 0.4;
    b.quad(V(x1, -0.1, oz - hz), V(x1, -0.1, oz + hz), V(x0, yb, oz + hz), V(x0, yb, oz - hz), "#aaa79e");
    for (const zs of [oz + hz, oz - hz]) b.quad(V(x1, -0.1, zs), V(x0, -0.1, zs), V(x0, yb, zs), V(x0, yb, zs), "#9d9a92");
  }
  // ramp road: embankment from the abutment outward, falling to the plain
  const topAt = (ax: number) => {
    if (ax <= abut) return dy;
    const t = (ax - abut) / (rampEnd - abut);
    return dy * (1 - t) + 0.12 * t;
  };
  const step = 8;
  const hw = W / 2 - 0.3; // roadway half width inside the rails
  for (const sx of [-1, 1]) {
    for (let ax = abut; ax < rampEnd; ax += step) {
      const a0 = ax;
      const a1 = Math.min(ax + step, rampEnd);
      const y0 = topAt(a0);
      const y1 = topAt(a1);
      const x0 = sx * a0;
      const x1 = sx * a1;
      const bot = -1.5;
      const f0 = (y0 - bot) * 2;
      const f1 = (y1 - bot) * 2;
      const o = sx > 0 ? 1 : -1;
      // top surface, then both side slopes
      b.quad(V(x0, y0, oz - hw - 0.3), V(x0, y0, oz + hw + 0.3), V(x1, y1, oz + hw + 0.3), V(x1, y1, oz - hw - 0.3), o > 0 ? "#4b4c50" : "#4b4c50");
      for (const s of [-1, 1]) {
        const zt = oz + s * (hw + 0.3);
        const quad = [V(x0, y0, zt), V(x0, bot, zt + s * f0), V(x1, bot, zt + s * f1), V(x1, y1, zt)];
        if ((s * o) > 0) b.quad(quad[1], quad[0], quad[3], quad[2], "#8d8b78");
        else b.quad(quad[0], quad[1], quad[2], quad[3], "#8d8b78");
      }
    }
  }
  // concrete rails along both edges, deck and ramps
  for (const sx of [-1, 1]) {
    for (let ax = 0; ax < rampEnd; ax += step) {
      const a1 = Math.min(ax + step, rampEnd);
      for (const s of [-1, 1]) {
        const z = oz + s * (W / 2 - 0.2);
        const h = (a: number) => (a < abut ? dy : topAt(a));
        b.box(sx * (ax + a1) / 2, (h(ax) + h(a1)) / 2 + 0.5, z, step + 0.05, 1.07, 0.42, "#c3c0b8");
      }
    }
  }
  // markings on the road above: double yellow center, white edges
  for (const sx of [-1, 1]) {
    for (let ax = 0; ax < rampEnd; ax += 8) {
      const a1 = Math.min(ax + 8, rampEnd);
      const h = (a: number) => (a < abut ? dy : topAt(a)) + 0.02;
      const x0 = sx * ax;
      const x1 = sx * a1;
      const strip = (zc: number, w: number, hex: string) =>
        sx > 0
          ? b.quad(V(x0, h(ax), zc - w / 2), V(x0, h(ax), zc + w / 2), V(x1, h(a1), zc + w / 2), V(x1, h(a1), zc - w / 2), hex)
          : b.quad(V(x1, h(a1), zc - w / 2), V(x1, h(a1), zc + w / 2), V(x0, h(ax), zc + w / 2), V(x0, h(ax), zc - w / 2), hex);
      // quads need to face up: reorder when the winding is wrong
      strip(oz - 0.14, 0.12, "#d9a521");
      strip(oz + 0.14, 0.12, "#d9a521");
      strip(oz - hw + 0.6, 0.14, "#dedede");
      strip(oz + hw - 0.6, 0.14, "#dedede");
    }
  }
  void X_PAVE;
  return b.toGeometry();
}

function tintRoadside(solid: MeshStandardMaterial, glow: MeshBasicMaterial, sign: MeshBasicMaterial, d: number) {
  solid.color.setScalar(mix(0.9, 1.1, d));
  glow.opacity = 1 - d;
  sign.color.setScalar(mix(0.5, 0.95, d));
}

export function Roadside() {
  const geo = useMemo(() => buildRoadside(), []);
  const ovp = useMemo(() => buildOverpass(), []);
  const solid = useMemo(() => applyBend(new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: DoubleSide })), []);
  const glow = useMemo(() => applyBend(new MeshBasicMaterial({ vertexColors: true, color: new Color(1.4, 1.2, 1.0), transparent: true, blending: AdditiveBlending, depthWrite: false })), []);
  const sign = useMemo(() => applyBend(new MeshBasicMaterial({ vertexColors: true })), []);
  const day = useDay();
  useFrame(() => tintRoadside(solid, glow, sign, day.current));
  useEffect(
    () => () => {
      [geo.solid, geo.glow, geo.signs, ovp, solid, glow, sign].forEach((x) => x.dispose());
    },
    [geo, ovp, solid, glow, sign],
  );
  return (
    <group>
      <mesh geometry={geo.solid} material={solid} />
      <mesh geometry={geo.glow} material={glow} />
      <mesh geometry={geo.signs} material={sign} />
      <mesh geometry={ovp} material={solid} />
    </group>
  );
}
