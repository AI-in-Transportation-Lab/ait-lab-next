"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { BoxGeometry, CylinderGeometry, Euler, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3 } from "three";
import { applyBend } from "./bend";
import { GANTRY_Z } from "./camera-path";
import { mix, useDay } from "./day";
import { makeSignTexture, SIGNS, type SignId } from "./signs";
import { X_PAVE } from "./lanes";

type Panel = { id: SignId; x: number; w: number; h: number };
type Gantry = { z: number; panels: Panel[] };

const WIDE = { w: 10.6, h: 4.64 };
const TALL = { w: 6.2, h: 4.26 };

export const GANTRIES: Gantry[] = [
  { z: GANTRY_Z[0], panels: [{ id: "route", x: 7.0, ...WIDE }] },
  {
    z: GANTRY_Z[1],
    panels: [
      { id: "sanAntonio", x: 3.4, ...TALL },
      { id: "austin", x: 10.0, ...TALL },
    ],
  },
  { z: GANTRY_Z[2], panels: [{ id: "advance", x: 7.0, ...WIDE }] },
  { z: GANTRY_Z[3], panels: [{ id: "exit", x: 7.0, ...WIDE }] },
];

/** Posts stand outside the outside shoulders, on concrete footings. */
const X1 = X_PAVE + 1.9;
const X0 = -X1;
const POST_H = 8.4;
const CHORD_TOP = 7.55;
const CHORD_BOT = 6.65;
const PANEL_Y = 9.75;

function tintFaces(mats: Map<SignId, MeshBasicMaterial>, d: number) {
  const k = mix(0.9, 1, d);
  mats.forEach((m) => m.color.setScalar(k));
}

/** Steel overhead sign gantries with CanvasTexture guide signs. Mount once the sign font is loaded. */
export function Gantries() {
  const { gl } = useThree();
  const anisotropy = Math.min(16, gl.capabilities.getMaxAnisotropy());

  const textures = useMemo(() => {
    const map = new Map<SignId, ReturnType<typeof makeSignTexture>>();
    for (const g of GANTRIES) for (const p of g.panels) if (!map.has(p.id)) map.set(p.id, makeSignTexture(SIGNS[p.id], anisotropy));
    return map;
  }, [anisotropy]);

  const faceMats = useMemo(() => {
    const m = new Map<SignId, MeshBasicMaterial>();
    textures.forEach((tex, id) => m.set(id, applyBend(new MeshBasicMaterial({ map: tex, color: "#ebebeb" }))));
    return m;
  }, [textures]);

  const day = useDay();
  useFrame(() => tintFaces(faceMats, day.current));

  const steel = useMemo(() => applyBend(new MeshStandardMaterial({ color: "#9aa0a8", roughness: 0.45, metalness: 0.55, emissive: "#262a30" })), []);
  const concrete = useMemo(() => applyBend(new MeshStandardMaterial({ color: "#b3b0a8", roughness: 0.95, emissive: "#1c1b19" })), []);
  const back = useMemo(() => applyBend(new MeshStandardMaterial({ color: "#8d939b", roughness: 0.55, metalness: 0.5 })), []);

  const plane = useMemo(() => new PlaneGeometry(1, 1), []);
  const box = useMemo(() => new BoxGeometry(1, 1, 1), []);
  const cyl = useMemo(() => new CylinderGeometry(0.5, 0.56, 1, 16), []);
  const strutRef = useRef<InstancedMesh>(null);

  const struts = useMemo(() => {
    const out: Matrix4[] = [];
    const q = new Quaternion();
    for (const g of GANTRIES) {
      let k = 0;
      const pitch = 1.3;
      for (let x = X0 + 0.7; x < X1 - 0.3; x += pitch) {
        const flip = k++ % 2 === 0 ? 1 : -1;
        q.setFromEuler(new Euler(0, 0, flip * 0.62));
        out.push(new Matrix4().compose(new Vector3(x, (CHORD_TOP + CHORD_BOT) / 2, g.z - 0.1), q, new Vector3(0.1, 1.2, 0.1)));
      }
    }
    return out;
  }, []);
  useLayoutEffect(() => {
    const mesh = strutRef.current;
    if (!mesh) return;
    struts.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
  }, [struts]);

  useEffect(
    () => () => {
      textures.forEach((t) => t.dispose());
      faceMats.forEach((m) => m.dispose());
      [steel, concrete, back, plane, box, cyl].forEach((x) => x.dispose());
    },
    [textures, faceMats, steel, concrete, back, plane, box, cyl],
  );

  const len = X1 - X0;
  const cx = (X0 + X1) / 2;
  return (
    <group>
      {GANTRIES.map((g) => (
        <group key={g.z} position={[0, 0, g.z]}>
          {[X0, X1].map((px) => (
            <group key={px}>
              <mesh geometry={cyl} material={concrete} position={[px, 0.45, -0.1]} scale={[1.5, 0.9, 1.5]} />
              <mesh geometry={box} material={steel} position={[px, POST_H / 2, -0.1]} scale={[0.6, POST_H, 0.6]} />
              <mesh geometry={box} material={steel} position={[px, 0.95, -0.1]} scale={[0.95, 0.12, 0.95]} />
            </group>
          ))}
          <mesh geometry={box} material={steel} position={[cx, CHORD_TOP, -0.1]} scale={[len, 0.2, 0.36]} />
          <mesh geometry={box} material={steel} position={[cx, CHORD_BOT, -0.1]} scale={[len, 0.2, 0.36]} />
          <mesh geometry={box} material={steel} position={[cx, CHORD_BOT - 0.55, 0.14]} scale={[len, 0.07, 0.07]} />
          {g.panels.map((p) => (
            <group key={p.id} position={[p.x, PANEL_Y, 0.35]}>
              <mesh geometry={box} material={back} scale={[p.w, p.h, 0.2]} />
              <mesh geometry={plane} material={faceMats.get(p.id)} position={[0, 0, 0.105]} scale={[p.w, p.h, 1]} />
            </group>
          ))}
        </group>
      ))}
      <instancedMesh ref={strutRef} args={[box, steel, struts.length]} count={struts.length} frustumCulled={false} />
    </group>
  );
}
