"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Box3, Color, DoubleSide, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, type Material, type Texture } from "three";
import { applyBend } from "./bend";
import { mix, useDay } from "./day";
import { useParts, type Part } from "./models";

/** Model-space bounds of all parts. */
export function partsBounds(parts: Part[]): Box3 {
  const b = new Box3();
  const t = new Box3();
  for (const p of parts) {
    if (!p.geometry.boundingBox) p.geometry.computeBoundingBox();
    t.copy(p.geometry.boundingBox!).applyMatrix4(p.matrix);
    b.union(t);
  }
  return b;
}

export type PropKind = "foliage" | "bark" | "rock" | "pole" | "lamp";

type Look = {
  /** Linear color multiplier at night and by day. */
  night: number;
  day: number;
  /** Hemisphere-style tint is done by scene lights; these only scale the albedo. */
  roughness?: number;
  metalness?: number;
};

const LOOK: Record<PropKind, Look> = {
  foliage: { night: 1.15, day: 1.25, roughness: 0.95 },
  bark: { night: 1.1, day: 1.15, roughness: 0.95 },
  rock: { night: 1.0, day: 1.0, roughness: 0.95 },
  pole: { night: 1.0, day: 1.0, roughness: 0.5, metalness: 0.55 },
  lamp: { night: 1.0, day: 1.0, roughness: 0.5, metalness: 0.5 },
};

type PropMaterial = { mat: MeshStandardMaterial | MeshBasicMaterial; look: Look; emissive?: boolean };

function makePropMaterial(src: Material, kind: PropKind): PropMaterial {
  const s = src as MeshStandardMaterial;
  const look = LOOK[kind];
  const isLamp = /^light$/i.test(s.name);
  if (isLamp) {
    const m = applyBend(new MeshBasicMaterial({ color: new Color(1.0, 0.72, 0.4).multiplyScalar(2.4), toneMapped: false }));
    return { mat: m, look, emissive: true };
  }
  const leaf = /leaf|leaves|texture_leaves/i.test(s.name);
  const m = new MeshStandardMaterial({
    map: s.map as Texture | null,
    color: s.map ? new Color(1, 1, 1) : s.color.clone(),
    roughness: look.roughness ?? 0.9,
    metalness: look.metalness ?? 0,
    alphaTest: leaf ? 0.5 : 0,
    side: leaf ? DoubleSide : 0,
  });
  return { mat: applyBend(m), look };
}

function tintProps(list: PropMaterial[], d: number) {
  for (const { mat, look, emissive } of list) {
    if (emissive) {
      (mat as MeshBasicMaterial).color.setRGB(1.0, 0.72, 0.4).multiplyScalar(mix(2.6, 0.5, d));
    } else {
      (mat as MeshStandardMaterial).color.setScalar(mix(look.night, look.day, d));
    }
  }
}

/**
 * A GLB prop drawn with one InstancedMesh per material. `unit` rescales the model so its height is `height`
 * meters (and then `placements` carry position, yaw and a scale of about 1).
 */
export function PropModel({ url, kind, height, placements, flipArms }: { url: string; kind: PropKind; height?: number; placements: Matrix4[]; flipArms?: boolean }) {
  const parts = useParts(url);
  const day = useDay();
  const mats = useMemo(() => parts.map((p) => makePropMaterial(p.material, kind)), [parts, kind]);
  useEffect(
    () => () => {
      mats.forEach((m) => m.mat.dispose());
    },
    [mats],
  );
  useFrame(() => tintProps(mats, day.current));
  const refs = useRef<(InstancedMesh | null)[]>([]);
  useLayoutEffect(() => {
    const b = partsBounds(parts);
    const h = b.max.y - b.min.y;
    const s = height ? height / h : 1;
    const unit = new Matrix4().makeScale(s, s, s);
    if (flipArms) unit.premultiply(new Matrix4().makeRotationY(Math.PI / 2));
    const lift = new Matrix4().makeTranslation(0, -b.min.y * s * (kind === "pole" || kind === "lamp" ? 1 : 0), 0);
    const m = new Matrix4();
    parts.forEach((p, i) => {
      const mesh = refs.current[i];
      if (!mesh) return;
      placements.forEach((pl, k) => {
        m.copy(pl).multiply(lift).multiply(unit).multiply(p.matrix);
        mesh.setMatrixAt(k, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  }, [parts, placements, height, flipArms, kind]);
  return (
    <>
      {parts.map((p, i) => (
        <instancedMesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          args={[p.geometry, mats[i].mat, Math.max(1, placements.length)]}
          count={placements.length}
          frustumCulled={false}
        />
      ))}
    </>
  );
}
