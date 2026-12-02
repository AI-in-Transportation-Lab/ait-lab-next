"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3, type Texture } from "three";
import { applyBend } from "./bend";
import { mix, useDay } from "./day";
import { Gantries } from "./gantries";
import { FRONT_CURB, FRONT_LANE_W, FRONT_X0, FRONT_X1, LAMP_Z, LANE_W, MEDIAN_HALF, ROAD_Z0, ROAD_Z1, X_EDGE, X_LANE0, X_PAVE, OUT_SHOULDER } from "./lanes";
import { PropModel } from "./props";
import { Roadside } from "./roadside";
import { extrudeProfile, flatStrip, merge } from "./road-geometry";
import { asphaltTexture, concreteTexture, grainTexture } from "./surface-textures";

const Z_NEAR = ROAD_Z0 + 40;
const PAINT_Y = 0.012;
const MARK_W = 0.15;
const DASH = 3.05;
const PERIOD = 12.19; // 10 ft dash and 30 ft gap

/** Dark, slightly bumpy asphalt. At night it carries a faint self-lit tone that stands in for headlight and lamp wash. */
function useAsphalt(widthM: number, lanes: number[], shoulders: [number, number][], seed: number) {
  const tex = useMemo(() => asphaltTexture({ widthM, lengthM: 24, lanes, shoulders, seed }), [widthM, lanes, shoulders, seed]);
  const grain = useMemo(() => {
    const g = grainTexture();
    g.repeat.set(widthM / 1.2, 24 / 1.2);
    return g;
  }, [widthM]);
  const mat = useMemo(
    () => applyBend(new MeshStandardMaterial({ map: tex, bumpMap: grain, bumpScale: 0.9, roughness: 0.93, metalness: 0, emissive: new Color(1, 1, 1), emissiveMap: tex, emissiveIntensity: 0.42 })),
    [tex, grain],
  );
  useEffect(
    () => () => {
      tex.dispose();
      grain.dispose();
      mat.dispose();
    },
    [tex, grain, mat],
  );
  return mat;
}

function tintRoad(mats: MeshStandardMaterial[], d: number) {
  for (const m of mats) {
    m.emissiveIntensity = mix(0.42, 0.03, d);
    m.color.setScalar(mix(1, 1.9, d));
  }
}

/** Carriageways, frontage roads, shoulders: the asphalt. */
function Pavement() {
  const mainLanes = useMemo(() => [-1, 0, 1].flatMap((k) => [X_PAVE + (X_LANE0 + LANE_W * (1 + k) - LANE_W * 0.5) * 1, X_PAVE - (X_LANE0 + LANE_W * (1 + k) - LANE_W * 0.5)]), []);
  const mainShoulders = useMemo<[number, number][]>(() => [[0, OUT_SHOULDER], [X_PAVE - X_LANE0, X_PAVE + X_LANE0], [2 * X_PAVE - OUT_SHOULDER, 2 * X_PAVE]], []);
  const frontLanes = useMemo(() => [FRONT_LANE_W / 2, FRONT_LANE_W * 1.5], []);
  const frontShoulders = useMemo<[number, number][]>(() => [[0, 0.5], [2 * FRONT_LANE_W - 0.3, 2 * FRONT_LANE_W]], []);
  const main = useAsphalt(2 * X_PAVE, mainLanes, mainShoulders, 5);
  const front = useAsphalt(2 * FRONT_LANE_W, frontLanes, frontShoulders, 9);
  const day = useDay();
  useFrame(() => tintRoad([main, front], day.current));

  const geos = useMemo(() => {
    const m = flatStrip(-X_PAVE, X_PAVE, 0, Z_NEAR, ROAD_Z1, 1, 24);
    const fr = flatStrip(FRONT_X0, FRONT_X1, 0, Z_NEAR, ROAD_Z1, 1, 24);
    const fl = flatStrip(-FRONT_X1, -FRONT_X0, 0, Z_NEAR, ROAD_Z1, 1, 24);
    return { m, fr, fl };
  }, []);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);
  return (
    <>
      <mesh geometry={geos.m} material={main} />
      <mesh geometry={geos.fr} material={front} />
      <mesh geometry={geos.fl} material={front} />
    </>
  );
}

function tintPaint(white: MeshStandardMaterial, yellow: MeshStandardMaterial, d: number) {
  white.emissiveIntensity = mix(0.5, 0.1, d);
  yellow.emissiveIntensity = mix(0.55, 0.12, d);
}

/** MUTCD markings: 10 ft dashes with 30 ft gaps, solid white on the right edge, solid yellow next to the median. */
function Markings() {
  const white = useMemo(() => applyBend(new MeshStandardMaterial({ color: "#e9eaed", roughness: 0.6, emissive: new Color("#9a9ca2"), emissiveIntensity: 0.5, polygonOffset: true, polygonOffsetFactor: -3 })), []);
  const yellow = useMemo(() => applyBend(new MeshStandardMaterial({ color: "#e3ad1c", roughness: 0.6, emissive: new Color("#b5820e"), emissiveIntensity: 0.55, polygonOffset: true, polygonOffsetFactor: -3 })), []);
  const day = useDay();
  useFrame(() => tintPaint(white, yellow, day.current));

  const solids = useMemo(() => {
    const line = (c: number) => flatStrip(c - MARK_W / 2, c + MARK_W / 2, PAINT_Y, Z_NEAR, ROAD_Z1, 1, 1);
    const w: ReturnType<typeof line>[] = [];
    const y: ReturnType<typeof line>[] = [];
    for (const sx of [1, -1]) {
      w.push(line(sx * (X_EDGE - 0.12))); // outside edge, white
      y.push(line(sx * (X_LANE0 + 0.12))); // next to the median, yellow
      w.push(line(sx * (FRONT_X1 - 0.2)));
      y.push(line(sx * (FRONT_X0 + 0.25)));
    }
    return { w: merge(w), y: merge(y) };
  }, []);
  useEffect(() => () => [solids.w, solids.y].forEach((g) => g.dispose()), [solids]);

  const dashGeo = useMemo(() => new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
  useEffect(() => () => dashGeo.dispose(), [dashGeo]);
  const dashes = useMemo(() => {
    const out: Matrix4[] = [];
    const q = new Quaternion();
    const lines: number[] = [];
    for (const sx of [1, -1]) {
      lines.push(sx * (X_LANE0 + LANE_W), sx * (X_LANE0 + 2 * LANE_W), sx * (FRONT_X0 + FRONT_LANE_W));
    }
    for (const x of lines) {
      for (let z = Z_NEAR - 2; z > ROAD_Z1; z -= PERIOD) out.push(new Matrix4().compose(new Vector3(x, PAINT_Y, z - DASH / 2), q, new Vector3(MARK_W, 1, DASH)));
    }
    return out;
  }, []);
  const dashRef = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = dashRef.current;
    if (!m) return;
    dashes.forEach((d, i) => m.setMatrixAt(i, d));
    m.instanceMatrix.needsUpdate = true;
  }, [dashes]);
  useEffect(() => () => [white, yellow].forEach((m) => m.dispose()), [white, yellow]);
  return (
    <>
      <mesh geometry={solids.w} material={white} renderOrder={1} />
      <mesh geometry={solids.y} material={yellow} renderOrder={1} />
      <instancedMesh ref={dashRef} args={[dashGeo, white, dashes.length]} frustumCulled={false} renderOrder={1} />
    </>
  );
}

function tintConcrete(mats: MeshStandardMaterial[], d: number) {
  for (const m of mats) {
    m.emissiveIntensity = mix(0.3, 0.02, d);
    m.color.setScalar(mix(1, 1.5, d));
  }
}

/** Single-slope concrete median barrier, 42 in tall, a curb on each frontage road and the pedestals under the lamps. */
function Concrete() {
  const tex = useMemo(() => concreteTexture(), []);
  const mat = useMemo(() => applyBend(new MeshStandardMaterial({ map: tex, roughness: 0.92, emissive: new Color(1, 1, 1), emissiveMap: tex, emissiveIntensity: 0.3 })), [tex]);
  const day = useDay();
  useFrame(() => tintConcrete([mat], day.current));
  const geos = useMemo(() => {
    const H = 1.07;
    const barrier = extrudeProfile(
      [
        [-MEDIAN_HALF, 0],
        [MEDIAN_HALF, 0],
        [MEDIAN_HALF, 0.1],
        [0.115, H],
        [-0.115, H],
        [-MEDIAN_HALF, 0.1],
      ],
      0,
      Z_NEAR,
      ROAD_Z1,
      6,
    );
    const curb: [number, number][] = [
      [0, -0.05],
      [0.3, -0.05],
      [0.3, 0.17],
      [0.05, 0.17],
      [0, 0.1],
    ];
    const curbR = extrudeProfile(curb, FRONT_X1, Z_NEAR, ROAD_Z1, 6);
    // mirrored profile for the west frontage road (flip x, reverse winding)
    const curbL = extrudeProfile([...curb].map(([x, y]) => [-x, y] as [number, number]).reverse(), -FRONT_X1, Z_NEAR, ROAD_Z1, 6);
    // lamp pedestals: a 1.1 x 1.5 m block 1 m tall around each pole
    const box = new BoxGeometry(1.15, 1.0, 1.6);
    const peds = LAMP_Z.map((z) => box.clone().translate(0, 0.5, z));
    box.dispose();
    return { barrier, curbR, curbL, peds: merge(peds) };
  }, []);
  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g.dispose());
      tex.dispose();
      mat.dispose();
    },
    [geos, tex, mat],
  );
  return (
    <>
      <mesh geometry={geos.barrier} material={mat} />
      <mesh geometry={geos.curbR} material={mat} />
      <mesh geometry={geos.curbL} material={mat} />
      <mesh geometry={geos.peds} material={mat} />
    </>
  );
}

const LAMP_H = 10.6;

/** Median double-arm light poles every 60 m (a CC0 model, scaled to a 35 ft mast), frontage road poles on the outer curb. */
function Lamps() {
  const median = useMemo(() => LAMP_Z.map((z) => new Matrix4().makeTranslation(0, 1.0, z)), []);
  const frontage = useMemo(() => {
    const out: Matrix4[] = [];
    for (const sx of [1, -1]) {
      for (let z = 60; z > ROAD_Z1 + 60; z -= 48) {
        const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), sx > 0 ? -Math.PI / 2 : Math.PI / 2);
        out.push(new Matrix4().compose(new Vector3(sx * (FRONT_CURB + 0.7), 0, z + sx * 9), q, new Vector3(1, 1, 1)));
      }
    }
    return out;
  }, []);
  return (
    <>
      <PropModel url="/models/lamp-double.glb" kind="lamp" height={LAMP_H} placements={median} />
      <PropModel url="/models/lamp-single.glb" kind="lamp" height={9.2} placements={frontage} />
    </>
  );
}

/* ---------- road, barrier, lamps, gantries ---------- */
export function RoadScene({ signsReady }: { signsReady: boolean }) {
  return (
    <group>
      <Pavement />
      <Markings />
      <Concrete />
      <Lamps />
      <Roadside />
      {signsReady && <Gantries />}
    </group>
  );
}

export type { Texture };
