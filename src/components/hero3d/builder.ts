import { BufferAttribute, BufferGeometry, Color, Vector3 } from "three";

/** Appends flat-shaded primitives with vertex colors into one geometry. Used for roadside massing and the overpass. */
export class Builder {
  pos: number[] = [];
  nrm: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  private c = new Color();

  private color(hex: string, k = 1) {
    this.c.set(hex);
    return [this.c.r * k, this.c.g * k, this.c.b * k] as const;
  }

  /** A quad with corners in counter-clockwise order seen from the front. */
  quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3, hex: string, k = 1) {
    const n = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(d, a));
    if (n.lengthSq() < 1e-10) return;
    n.normalize();
    const base = this.pos.length / 3;
    const col = this.color(hex, k);
    for (const p of [a, b, c, d]) {
      this.pos.push(p.x, p.y, p.z);
      this.nrm.push(n.x, n.y, n.z);
      this.col.push(col[0], col[1], col[2]);
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /** Axis aligned box by center and size. */
  box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, hex: string, k = 1) {
    const x0 = cx - sx / 2;
    const x1 = cx + sx / 2;
    const y0 = cy - sy / 2;
    const y1 = cy + sy / 2;
    const z0 = cz - sz / 2;
    const z1 = cz + sz / 2;
    const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
    this.quad(V(x0, y0, z1), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z1), hex, k * 0.92); // +z
    this.quad(V(x1, y0, z0), V(x0, y0, z0), V(x0, y1, z0), V(x1, y1, z0), hex, k * 0.82); // -z
    this.quad(V(x1, y0, z1), V(x1, y0, z0), V(x1, y1, z0), V(x1, y1, z1), hex, k * 0.88); // +x
    this.quad(V(x0, y0, z0), V(x0, y0, z1), V(x0, y1, z1), V(x0, y1, z0), hex, k * 0.88); // -x
    this.quad(V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0), V(x0, y1, z0), hex, k * 1.05); // top
  }

  /** A thin bar between two points (wires, rails). */
  bar(p: Vector3, q: Vector3, t: number, hex: string) {
    const d = new Vector3().subVectors(q, p);
    const len = d.length();
    const f = d.clone().normalize();
    const up = Math.abs(f.y) > 0.95 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
    const r = new Vector3().crossVectors(f, up).normalize().multiplyScalar(t / 2);
    const u = new Vector3().crossVectors(r, f).normalize().multiplyScalar(t / 2);
    const corners = (o: Vector3) => [o.clone().sub(r).sub(u), o.clone().add(r).sub(u), o.clone().add(r).add(u), o.clone().sub(r).add(u)];
    const a = corners(p);
    const b = corners(q);
    void len;
    const faces: [number, number][] = [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
    ];
    for (const [i, j] of faces) this.quad(a[i], a[j], b[j], b[i], hex);
  }

  /** A vertical cylinder as an n-gon prism. */
  cyl(cx: number, y0: number, y1: number, cz: number, r: number, hex: string, n = 10) {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      const p0 = new Vector3(cx + Math.cos(a0) * r, y0, cz + Math.sin(a0) * r);
      const p1 = new Vector3(cx + Math.cos(a1) * r, y0, cz + Math.sin(a1) * r);
      this.quad(p1, p0, new Vector3(p0.x, y1, p0.z), new Vector3(p1.x, y1, p1.z), hex, 0.9 + 0.15 * Math.cos((a0 + a1) / 2 - 0.8));
    }
  }

  toGeometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(this.nrm), 3));
    g.setAttribute("color", new BufferAttribute(new Float32Array(this.col), 3));
    g.setIndex(this.pos.length / 3 > 65535 ? new BufferAttribute(new Uint32Array(this.idx), 1) : new BufferAttribute(new Uint16Array(this.idx), 1));
    return g;
  }
}
