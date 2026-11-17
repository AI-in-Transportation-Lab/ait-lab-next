"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointsMaterial, Quaternion, Vector3 } from "three";
import { applyBend } from "./bend";
import { mix, useDay } from "./day";
import { horizonTexture, radialTexture } from "./textures";
import { mulberry32 } from "./traffic-sim";
import { LAMP_Z, ROAD_TOP } from "./lanes";
import type { SceneQuality } from "./models";
import { PropModel } from "./props";
import { grassTexture } from "./surface-textures";
import { makeScatter } from "./scatter";
import { buildTerrain } from "./terrain";

const LAMP_HEAD_Y = 11.4;
const LAMP_ARM_X = 2.7;

type EnvRig = {
  ground: MeshStandardMaterial;
  pool: MeshBasicMaterial;
  glow: PointsMaterial;
  far: PointsMaterial;
  blob: MeshBasicMaterial;
  horizon: MeshBasicMaterial | null;
  sun: MeshBasicMaterial | null;
};

function envTint(d: number, r: EnvRig) {
  r.ground.color.setScalar(mix(0.32, 1.0, d));
  r.ground.emissiveIntensity = mix(0.1, 0, d);
  r.pool.opacity = 1 - d;
  r.glow.opacity = 1 - d;
  r.far.opacity = 0.9 * (1 - d);
  r.blob.opacity = mix(0.38, 0.3, d);
  r.horizon?.color.setRGB(1.0, 0.55, 0.22).multiplyScalar(0.035 * (1 - d));
  r.sun?.color.setRGB(1.0, 0.93, 0.78).multiplyScalar(1.1 * d);
}

/** Lamp glows fade out as the camera nears them, so a lamp head never washes over the lens. */
function fadeGlows(geo: BufferGeometry, cam: Vector3) {
  const pos = geo.getAttribute("position") as BufferAttribute;
  const col = geo.getAttribute("color") as BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const dx = pos.getX(i) - cam.x;
    const dy = pos.getY(i) - cam.y;
    const dz = pos.getZ(i) - cam.z;
    const k = Math.min(1, Math.max(0, (Math.sqrt(dx * dx + dy * dy + dz * dz) - 9) / 26));
    const f = k * k * (3 - 2 * k);
    col.setXYZ(i, f, f, f);
  }
  col.needsUpdate = true;
}

/* ---------- ground, trees, horizon, distant lights, lamp glow ---------- */
export function Environment({ quality }: { quality: SceneQuality }) {
  const radial = useMemo(() => radialTexture(), []);
  const horizon = useMemo(() => horizonTexture(), []);
  const grass = useMemo(() => grassTexture(), []);
  useEffect(
    () => () => {
      radial.dispose();
      horizon.dispose();
      grass.dispose();
    },
    [radial, horizon, grass],
  );

  const terrain = useMemo(() => buildTerrain(), []);
  useEffect(() => () => terrain.dispose(), [terrain]);
  const ground = useMemo(() => applyBend(new MeshStandardMaterial({ map: grass, vertexColors: true, roughness: 1, emissive: new Color("#1a2210") })), [grass]);
  const pool = useMemo(
    () => applyBend(new MeshBasicMaterial({ map: radial, color: new Color(1.0, 0.64, 0.32).multiplyScalar(0.85), transparent: true, blending: AdditiveBlending, depthWrite: false })),
    [radial],
  );
  const glow = useMemo(
    () =>
      applyBend(
        new PointsMaterial({ map: radial, color: new Color(1.0, 0.72, 0.4).multiplyScalar(2.6), size: 3.2, sizeAttenuation: true, vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false }),
      ),
    [radial],
  );
  const blob = useMemo(() => applyBend(new MeshBasicMaterial({ color: "#000000", map: radial, transparent: true, opacity: 0.35, depthWrite: false })), [radial]);
  useEffect(() => () => [ground, pool, glow, blob].forEach((m) => m.dispose()), [ground, pool, glow, blob]);

  // pools of light on the road under every lamp head
  const poolRef = useRef<InstancedMesh>(null);
  const glowGeo = useMemo(() => {
    const g = new BufferGeometry();
    const pts: number[] = [];
    LAMP_Z.forEach((z) => {
      pts.push(-LAMP_ARM_X, LAMP_HEAD_Y, z, LAMP_ARM_X, LAMP_HEAD_Y, z);
    });
    g.setAttribute("position", new BufferAttribute(new Float32Array(pts), 3));
    const colors = new BufferAttribute(new Float32Array(pts.length).fill(1), 3);
    colors.setUsage(DynamicDrawUsage);
    g.setAttribute("color", colors);
    return g;
  }, []);
  useEffect(() => () => glowGeo.dispose(), [glowGeo]);
  const farGroup = useRef<Group>(null);
  const horizonMat = useRef<MeshBasicMaterial>(null);
  const sunMat = useRef<MeshBasicMaterial>(null);
  const day = useDay();
  const { camera } = useThree();
  const planeGeo = useMemo(() => new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
  useEffect(() => () => planeGeo.dispose(), [planeGeo]);
  useLayoutEffect(() => {
    const mesh = poolRef.current;
    if (!mesh) return;
    let k = 0;
    LAMP_Z.forEach((z) => {
      [-LAMP_ARM_X - 0.8, LAMP_ARM_X + 0.8].forEach((x) => {
        mesh.setMatrixAt(k++, new Matrix4().compose(new Vector3(x, ROAD_TOP + 0.04, z), new Quaternion(), new Vector3(17, 1, 36)));
      });
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  // faint far-away town lights, strongest toward Austin straight ahead
  const far = useMemo(() => {
    const rnd = mulberry32(7);
    const n = quality.small ? 160 : 380;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const side = rnd() < 0.5 ? -1 : 1;
      pos[i * 3] = side * (30 + rnd() * rnd() * 300) + 40;
      pos[i * 3 + 1] = 0.6 + rnd() * 6;
      pos[i * 3 + 2] = -300 - rnd() * 110;
      const warm = rnd();
      const k = 0.3 + rnd() * 0.9;
      col[i * 3] = (warm < 0.85 ? 1 : 0.6) * k;
      col[i * 3 + 1] = (warm < 0.85 ? 0.68 : 0.7) * k;
      col[i * 3 + 2] = (warm < 0.85 ? 0.38 : 1) * k;
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(pos, 3));
    g.setAttribute("color", new BufferAttribute(col, 3));
    const m = new PointsMaterial({ map: radial, vertexColors: true, size: 5, sizeAttenuation: true, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false, fog: false });
    return { g, m };
  }, [radial, quality.small]);
  useEffect(
    () => () => {
      far.g.dispose();
      far.m.dispose();
    },
    [far],
  );

  const scatter = useMemo(() => makeScatter(quality.small), [quality.small]);
  const blobRef = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = blobRef.current;
    if (!mesh) return;
    scatter.blobs.forEach(([x, z, r], i) => {
      mesh.setMatrixAt(i, new Matrix4().compose(new Vector3(x, 0.06, z), new Quaternion(), new Vector3(r * 2.2, 1, r * 2.2)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [scatter]);

  useFrame(() => {
    envTint(day.current, { ground, pool, glow, far: far.m, blob, horizon: horizonMat.current, sun: sunMat.current });
    if (farGroup.current) farGroup.current.position.z = camera.position.z - 68;
    fadeGlows(glowGeo, camera.position);
  });

  return (
    <group>
      <mesh geometry={terrain} material={ground} />
      <group ref={farGroup}>
        <mesh position={[10, 28, -392]}>
          <planeGeometry args={[1100, 40]} />
          <meshBasicMaterial ref={horizonMat} map={horizon} color={new Color(1.0, 0.55, 0.22).multiplyScalar(0.035)} transparent blending={AdditiveBlending} depthWrite={false} fog={false} />
        </mesh>
        <mesh position={[120, 120, -440]}>
          <planeGeometry args={[150, 150]} />
          <meshBasicMaterial ref={sunMat} map={radial} color="#000000" transparent blending={AdditiveBlending} depthWrite={false} fog={false} />
        </mesh>
        <points geometry={far.g} material={far.m} frustumCulled={false} />
      </group>
      <points geometry={glowGeo} material={glow} frustumCulled={false} />
      <instancedMesh ref={poolRef} args={[planeGeo, pool, LAMP_Z.length * 2]} frustumCulled={false} renderOrder={2} />
      <instancedMesh ref={blobRef} args={[planeGeo, blob, Math.max(1, scatter.blobs.length)]} count={scatter.blobs.length} frustumCulled={false} renderOrder={1} />
      <PropModel url="/models/oak-twisted.glb" kind="foliage" height={11} placements={scatter.oakTwisted} />
      <PropModel url="/models/oak-round.glb" kind="foliage" height={9.5} placements={scatter.oakRound} />
      <PropModel url="/models/cedar-a.glb" kind="foliage" height={6.6} placements={scatter.cedarA} />
      <PropModel url="/models/cedar-b.glb" kind="foliage" height={6.2} placements={scatter.cedarB} />
      <PropModel url="/models/scrub.glb" kind="foliage" height={1.1} placements={scatter.scrub} />
      <PropModel url="/models/rock-large.glb" kind="rock" height={1.7} placements={scatter.rockLarge} />
      <PropModel url="/models/rock-medium.glb" kind="rock" height={1.0} placements={scatter.rockMedium} />
    </group>
  );
}
