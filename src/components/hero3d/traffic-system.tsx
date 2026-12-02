"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { AdditiveBlending, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3 } from "three";
import { applyBend } from "./bend";
import { isLightTheme, mix, useDay } from "./day";
import { buildEnvMaps, type EnvMaps } from "./env-map";
import { LANES, ROAD_TOP } from "./lanes";
import { mergeParts, useParts, type SceneQuality } from "./models";
import { radialTexture } from "./textures";
import { carZ, createTraffic, mulberry32, stepTraffic, type SimCar } from "./traffic-sim";
import { VEHICLES } from "./vehicles";

export { VEHICLES };

const CAR_LENGTHS = VEHICLES.map((v) => v.length);
const CAR_WEIGHTS = VEHICLES.map((v) => v.w);
const CAR_HEAVY = VEHICLES.map((v) => v.heavy);

type Mats = { body: MeshPhysicalMaterial; glass: MeshPhysicalMaterial; trim: MeshStandardMaterial; light: MeshBasicMaterial };

function makeMats(): Mats {
  const body = applyBend(new MeshPhysicalMaterial({ color: "#ffffff", metalness: 0.62, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1 }));
  const glass = applyBend(new MeshPhysicalMaterial({ color: "#10151c", metalness: 0.85, roughness: 0.06, clearcoat: 0.6, clearcoatRoughness: 0.02, envMapIntensity: 1.3 }));
  const trim = applyBend(new MeshStandardMaterial({ vertexColors: true, metalness: 0.12, roughness: 0.62, envMapIntensity: 0.5 }));
  const light = applyBend(new MeshBasicMaterial({ vertexColors: true, color: new Color(3, 3, 3), toneMapped: false }));
  return { body, glass, trim, light };
}

function tintVehicles(m: Mats, env: EnvMaps, d: number) {
  const map = d > 0.5 ? env.day : env.night;
  for (const x of [m.body, m.glass, m.trim]) {
    if (x.envMap !== map) {
      x.envMap = map;
      x.needsUpdate = true;
    }
  }
  m.body.envMapIntensity = mix(0.85, 1.0, d);
  m.glass.envMapIntensity = mix(1.7, 1.3, d);
  m.trim.envMapIntensity = mix(0.9, 0.5, d);
  m.light.color.setScalar(mix(3.4, 0.35, d));
}

type TypeMeshes = { meshes: InstancedMesh[]; shadowless?: boolean };

/** One vehicle type: merged geometry per material group, instanced. */
function VehicleModel({
  index,
  count,
  mats,
  setMeshes,
}: {
  index: number;
  count: number;
  mats: Mats;
  setMeshes: (index: number, meshes: InstancedMesh[]) => void;
}) {
  const parts = useParts(VEHICLES[index].url);
  const geos = useMemo(() => {
    const attrs = ["position", "normal", "color"];
    const by = (names: string[]) => mergeParts(parts, (p) => names.includes(p.name), attrs);
    return {
      body: by(["body"]),
      glass: by(["glass"]),
      trim: by(["trim"]),
      light: by(["head", "tail", "blue"]),
    };
  }, [parts]);
  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g?.dispose());
    },
    [geos],
  );
  const refs = useRef<Record<string, InstancedMesh | null>>({});
  useLayoutEffect(() => {
    const ms: InstancedMesh[] = [];
    for (const k of ["body", "glass", "trim", "light"]) {
      const m = refs.current[k];
      if (m) {
        m.instanceMatrix.setUsage(DynamicDrawUsage);
        ms.push(m);
      }
    }
    const body = refs.current.body;
    if (body) {
      const cols = new Float32Array(Math.max(count, 1) * 3);
      const rnd = mulberry32(5 + index * 13);
      const pal = VEHICLES[index].paint;
      const total = pal.reduce((a, b) => a + b[1], 0);
      for (let i = 0; i < count; i++) {
        let r = rnd() * total;
        let c = pal[0][0];
        for (const [hex, w] of pal) {
          r -= w;
          if (r <= 0) {
            c = hex;
            break;
          }
        }
        const col = new Color(c);
        cols[i * 3] = col.r;
        cols[i * 3 + 1] = col.g;
        cols[i * 3 + 2] = col.b;
      }
      body.instanceColor = new InstancedBufferAttribute(cols, 3);
    }
    setMeshes(index, ms);
    return () => setMeshes(index, []);
  }, [index, count, geos, setMeshes]);
  const entries: [string, BufferGeometry | null, Mats[keyof Mats]][] = [
    ["body", geos.body, mats.body],
    ["glass", geos.glass, mats.glass],
    ["trim", geos.trim, mats.trim],
    ["light", geos.light, mats.light],
  ];
  return (
    <>
      {entries.map(([k, g, m]) =>
        g ? (
          <instancedMesh
            key={k}
            ref={(el) => {
              refs.current[k] = el;
            }}
            args={[g, m, Math.max(count, 1)]}
            count={count}
            frustumCulled={false}
          />
        ) : null,
      )}
    </>
  );
}

function tintLights(off: MeshBasicMaterial[], tail: MeshBasicMaterial, shadow: MeshBasicMaterial, d: number) {
  for (const m of off) m.opacity = 1 - d;
  tail.opacity = 1 - 0.85 * d;
  shadow.opacity = mix(0.5, 0.42, d);
}

/**
 * Traffic on the lanes in lanes.ts. Everything about the vehicles lives here, in vehicles.ts and traffic-sim.ts:
 * the models, their placement, the paint and the lights.
 */
export function TrafficSystem({ quality, active }: { quality: SceneQuality; active: boolean }) {
  const { camera, gl } = useThree();
  const cars = useMemo<SimCar[]>(() => createTraffic(LANES, quality.carsPerLane, CAR_LENGTHS, CAR_WEIGHTS, CAR_HEAVY), [quality.carsPerLane]);
  const counts = useMemo(() => VEHICLES.map((_, t) => cars.filter((c) => c.type === t).length), [cars]);
  const typeMeshes = useRef<TypeMeshes[]>(VEHICLES.map(() => ({ meshes: [] })));
  const setMeshes = useMemo(
    () => (i: number, meshes: InstancedMesh[]) => {
      typeMeshes.current[i] = { meshes };
    },
    [],
  );
  const env = useMemo(() => buildEnvMaps(gl), [gl]);
  // The reflection map is in place before the first compile, so the paint shaders are not rebuilt on the first frame.
  const mats = useMemo(() => {
    const m = makeMats();
    const map = isLightTheme() ? env.day : env.night;
    for (const x of [m.body, m.glass, m.trim]) x.envMap = map;
    return m;
  }, [env]);
  useEffect(
    () => () => {
      env.dispose();
      Object.values(mats).forEach((m) => m.dispose());
    },
    [env, mats],
  );

  const radial = useMemo(() => radialTexture(), []);
  const box = useMemo(() => new PlaneGeometry(1, 1), []);
  const flat = useMemo(() => new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
  const headMat = useMemo(
    () => applyBend(new MeshBasicMaterial({ color: new Color(1.0, 0.86, 0.62).multiplyScalar(1.7), map: radial, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })),
    [radial],
  );
  const tailMat = useMemo(
    () => applyBend(new MeshBasicMaterial({ color: new Color(1.0, 0.08, 0.05).multiplyScalar(2.2), map: radial, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })),
    [radial],
  );
  const beamMat = useMemo(
    () => applyBend(new MeshBasicMaterial({ color: new Color(1.0, 0.82, 0.55).multiplyScalar(0.42), map: radial, transparent: true, blending: AdditiveBlending, depthWrite: false })),
    [radial],
  );
  const washMat = useMemo(
    () => applyBend(new MeshBasicMaterial({ color: new Color(1.0, 0.1, 0.06).multiplyScalar(0.2), map: radial, transparent: true, blending: AdditiveBlending, depthWrite: false })),
    [radial],
  );
  const shadowMat = useMemo(
    () => applyBend(new MeshBasicMaterial({ color: "#000000", map: radial, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })),
    [radial],
  );
  useEffect(
    () => () => {
      [radial, box, flat, headMat, tailMat, beamMat, washMat, shadowMat].forEach((x) => x.dispose());
    },
    [radial, box, flat, headMat, tailMat, beamMat, washMat, shadowMat],
  );

  // Lights are for the night. In daylight the beams and road wash are off and the tail lights are faint.
  const day = useDay();
  useFrame(() => {
    tintLights([headMat, beamMat, washMat], tailMat, shadowMat, day.current);
    tintVehicles(mats, env, day.current);
  });

  const n = cars.length;
  const heads = useRef<InstancedMesh>(null);
  const tails = useRef<InstancedMesh>(null);
  const beams = useRef<InstancedMesh>(null);
  const wash = useRef<InstancedMesh>(null);
  const shadows = useRef<InstancedMesh>(null);
  const time = useRef(0);
  const lastCamZ = useRef<number | null>(null);
  const rnd = useMemo(() => mulberry32(99), []);

  const tmp = useMemo(
    () => ({
      p: new Vector3(),
      q: new Quaternion(),
      s: new Vector3(1, 1, 1),
      m: new Matrix4(),
      l: new Matrix4(),
      qa: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI),
      qb: new Quaternion(),
      pos: new Vector3(),
      sc: new Vector3(),
    }),
    [],
  );

  useLayoutEffect(() => {
    [heads, tails, beams, wash, shadows].forEach((r) => r.current?.instanceMatrix.setUsage(DynamicDrawUsage));
  }, []);

  const write = (dt: number) => {
    time.current += dt;
    const t = time.current;
    const camZ = camera.position.z;
    const fwd = lastCamZ.current === null ? 0 : lastCamZ.current - camZ;
    lastCamZ.current = camZ;
    stepTraffic(cars, LANES, dt, fwd, rnd);
    const counters = VEHICLES.map(() => 0);
    const { p, q, s, m, l, qa, qb, pos, sc } = tmp;
    cars.forEach((car, ci) => {
      const lane = LANES[car.lane];
      const vt = VEHICLES[car.type];
      const f = lane.dir < 0 ? -1 : 1; // models face +z; same direction cars face -z
      const x = lane.x + Math.sin(t * car.freq + car.phase) * 0.09;
      p.set(x, ROAD_TOP, carZ(car, lane, camZ));
      q.copy(lane.dir < 0 ? qa : qb.identity());
      m.compose(p, q, s);
      const k = counters[car.type]++;
      typeMeshes.current[car.type].meshes.forEach((mesh) => mesh.setMatrixAt(k, m));
      const hx = vt.head.x - 0.2;
      const tx = vt.tail.x - 0.2;
      const quad = (mesh: InstancedMesh | null, slot: number, lx: number, ly: number, lz: number, w: number, h: number) => {
        if (!mesh) return;
        pos.set(p.x + f * lx, p.y + ly, p.z + f * lz);
        sc.set(w, h, 1);
        l.compose(pos, q, sc);
        mesh.setMatrixAt(slot, l);
      };
      quad(heads.current, ci * 2, -hx, vt.head.y, vt.head.z + 0.03, 0.62, 0.4);
      quad(heads.current, ci * 2 + 1, hx, vt.head.y, vt.head.z + 0.03, 0.62, 0.4);
      quad(tails.current, ci * 2, -tx, vt.tail.y, vt.tail.z - 0.03, 0.8, 0.4);
      quad(tails.current, ci * 2 + 1, tx, vt.tail.y, vt.tail.z - 0.03, 0.8, 0.4);
      const bl = 15;
      if (beams.current) {
        pos.set(p.x, ROAD_TOP + 0.05, p.z + f * (vt.front + bl * 0.45));
        sc.set(5.6, 1, bl);
        l.compose(pos, q, sc);
        beams.current.setMatrixAt(ci, l);
      }
      if (wash.current) {
        pos.set(p.x, ROAD_TOP + 0.05, p.z + f * (vt.back - 2.2));
        sc.set(4.2, 1, 7);
        l.compose(pos, q, sc);
        wash.current.setMatrixAt(ci, l);
      }
      if (shadows.current) {
        pos.set(p.x, ROAD_TOP + 0.02, p.z);
        sc.set(vt.width * 1.55, 1, vt.length * 1.18);
        l.compose(pos, q, sc);
        shadows.current.setMatrixAt(ci, l);
      }
    });
    typeMeshes.current.forEach((tm) => tm.meshes.forEach((mesh) => (mesh.instanceMatrix.needsUpdate = true)));
    [heads, tails, beams, wash, shadows].forEach((r) => {
      if (r.current) r.current.instanceMatrix.needsUpdate = true;
    });
  };

  useFrame((_, delta) => {
    if (active) write(Math.min(delta, 0.05));
  });
  // Lay the cars out once so the first frame is already full of traffic.
  useLayoutEffect(() => {
    write(0);
  });

  return (
    <>
      <instancedMesh ref={shadows} args={[flat, shadowMat, n]} frustumCulled={false} renderOrder={2} />
      {VEHICLES.map((_, i) => (
        <VehicleModel key={i} index={i} count={counts[i]} mats={mats} setMeshes={setMeshes} />
      ))}
      <instancedMesh ref={heads} args={[box, headMat, n * 2]} frustumCulled={false} renderOrder={4} />
      <instancedMesh ref={tails} args={[box, tailMat, n * 2]} frustumCulled={false} renderOrder={4} />
      <instancedMesh ref={beams} args={[flat, beamMat, n]} frustumCulled={false} renderOrder={3} />
      <instancedMesh ref={wash} args={[flat, washMat, n]} frustumCulled={false} renderOrder={3} />
    </>
  );
}
