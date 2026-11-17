"use client";

import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { BufferAttribute, BufferGeometry, Matrix4, Mesh, type Material } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type SceneQuality = {
  carsPerLane: number;
  bloom: boolean;
  small: boolean;
};

/** A mesh of a loaded model with its world matrix and material name. */
export type Part = { geometry: BufferGeometry; material: Material; matrix: Matrix4; name: string };

/** Loads a GLB (meshopt compressed) and lists its meshes with their world matrices. */
export function useParts(url: string): Part[] {
  const gltf = useGLTF(url, false, true);
  return useMemo(() => {
    gltf.scene.updateMatrixWorld(true);
    const parts: Part[] = [];
    gltf.scene.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh) parts.push({ geometry: m.geometry, material: m.material as Material, matrix: m.matrixWorld.clone(), name: (m.material as Material).name });
    });
    return parts;
  }, [gltf]);
}

/**
 * Copies attributes as float32 (meshopt quantizes positions and colors), bakes `matrix` and returns an indexed
 * geometry with only the listed attributes.
 */
export function bakedGeometry(src: BufferGeometry, matrix: Matrix4, attrs: string[]): BufferGeometry {
  const g = new BufferGeometry();
  for (const name of attrs) {
    const a = src.getAttribute(name);
    if (!a) continue;
    const s = a.itemSize;
    const arr = new Float32Array(a.count * s);
    for (let i = 0; i < a.count; i++) {
      arr[i * s] = a.getX(i);
      if (s > 1) arr[i * s + 1] = a.getY(i);
      if (s > 2) arr[i * s + 2] = a.getZ(i);
    }
    g.setAttribute(name, new BufferAttribute(arr, s));
  }
  if (src.index) g.setIndex(new BufferAttribute(new Uint32Array(Array.from(src.index.array)), 1));
  g.applyMatrix4(matrix);
  return g;
}

/** Merges the parts matching `test` into one geometry (positions baked), or null. */
export function mergeParts(parts: Part[], test: (p: Part) => boolean, attrs: string[]): BufferGeometry | null {
  const list = parts.filter(test).map((p) => bakedGeometry(p.geometry, p.matrix, attrs));
  if (!list.length) return null;
  const g = list.length === 1 ? list[0] : mergeGeometries(list, false);
  if (g && list.length > 1) list.forEach((x) => x.dispose());
  return g;
}
