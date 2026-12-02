import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Straight geometry is bent by the vertex shader (bend.ts), so long strips are cut into short segments. */
export const SEG = 10;

/** A flat quad strip on the XZ plane between x0 and x1, from z0 down to z1, in segments of SEG meters. UV: u across x, v along z. */
export function flatStrip(x0: number, x1: number, y: number, z0: number, z1: number, uRepeat: number, vMeters: number, uOff = 0): BufferGeometry {
  const n = Math.max(1, Math.ceil((z0 - z1) / SEG));
  const pos: number[] = [];
  const uv: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const z = z0 + ((z1 - z0) * i) / n;
    pos.push(x0, y, z, x1, y, z);
    nrm.push(0, 1, 0, 0, 1, 0);
    uv.push(uOff, z / vMeters, uOff + uRepeat, z / vMeters);
  }
  for (let i = 0; i < n; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nrm, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/**
 * Extrudes a closed 2D profile (x, y pairs, counter-clockwise seen from +z) along z in SEG meter steps, with flat
 * shading per face. UV: u around the profile (0..1), v along z in `vMeters`.
 */
export function extrudeProfile(profile: [number, number][], x: number, z0: number, z1: number, vMeters: number): BufferGeometry {
  const n = Math.max(1, Math.ceil((z0 - z1) / SEG));
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const m = profile.length;
  let base = 0;
  for (let e = 0; e < m; e++) {
    const [ax, ay] = profile[e];
    const [bx, by] = profile[(e + 1) % m];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    const nx = dy / len;
    const ny = -dx / len;
    for (let i = 0; i <= n; i++) {
      const z = z0 + ((z1 - z0) * i) / n;
      pos.push(x + ax, ay, z, x + bx, by, z);
      nrm.push(nx, ny, 0, nx, ny, 0);
      uv.push(e / m, z / vMeters, (e + 1) / m, z / vMeters);
    }
    for (let i = 0; i < n; i++) {
      const a = base + i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    base += (n + 1) * 2;
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nrm, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Sets a constant vertex color on a geometry. */
export function paint(g: BufferGeometry, c: Color | string | number, k = 1): BufferGeometry {
  const col = new Color(c as never).multiplyScalar(k);
  const n = g.getAttribute("position").count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = col.r;
    a[i * 3 + 1] = col.g;
    a[i * 3 + 2] = col.b;
  }
  g.setAttribute("color", new BufferAttribute(a, 3));
  return g;
}

/** Merges geometries after making sure they are non-indexed or indexed alike and share attributes. */
export function merge(list: BufferGeometry[]): BufferGeometry {
  const keep = ["position", "normal", "uv", "color"];
  const have = keep.filter((k) => list.every((g) => g.getAttribute(k)));
  const clean = list.map((g) => {
    const c = g.clone();
    for (const name of Object.keys(c.attributes)) if (!have.includes(name)) c.deleteAttribute(name);
    return c;
  });
  const out = mergeGeometries(clean, false);
  if (!out) throw new Error("merge failed");
  list.forEach((g) => g.dispose());
  return out;
}
