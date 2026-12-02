import { CanvasTexture, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace, NoColorSpace } from "three";
import { mulberry32 } from "./traffic-sim";

/* Procedural surface textures for the hero road. Canvas drawn once, seamless along v. */

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d", { willReadFrequently: true })! };
}

function finish(c: HTMLCanvasElement, srgb: boolean, anis = 8) {
  const t = new CanvasTexture(c);
  t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = anis;
  return t;
}

/** Tileable value-noise grid, periodic in both directions. */
function gridNoise(n: number, rnd: () => number) {
  const g = new Float32Array(n * n);
  for (let i = 0; i < g.length; i++) g[i] = rnd();
  return (u: number, v: number) => {
    const x = ((u % 1) + 1) % 1 * n;
    const y = ((v % 1) + 1) % 1 * n;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = g[(y0 % n) * n + (x0 % n)];
    const b = g[(y0 % n) * n + ((x0 + 1) % n)];
    const c = g[(((y0 + 1) % n) * n) + (x0 % n)];
    const d = g[(((y0 + 1) % n) * n) + ((x0 + 1) % n)];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

export type AsphaltSpec = {
  /** Width covered by the texture, meters (u 0..1). */
  widthM: number;
  /** Length covered by one repeat in v, meters. */
  lengthM: number;
  /** Lane centers from the left edge of the texture, meters. */
  lanes: number[];
  /** Pavement kinds by x range from the left edge: shoulders read a little lighter. */
  shoulders: [number, number][];
  px?: number;
  seed?: number;
};

/** Worn asphalt: aggregate speckle, mottling, darker polished wheel tracks, a few cracks and patches. */
export function asphaltTexture(spec: AsphaltSpec) {
  const W = spec.px ?? 1024;
  const H = 1024;
  const { c, ctx } = canvas(W, H);
  const rnd = mulberry32(spec.seed ?? 5);
  const blot = gridNoise(8, rnd);
  const blot2 = gridNoise(32, rnd);
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const pxM = W / spec.widthM;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const m = x / pxM;
      let v = 70 + (blot(x / W, y / H) - 0.5) * 20 + (blot2(x / W, y / H) - 0.5) * 12;
      // wheel tracks
      let dark = 0;
      for (const lc of spec.lanes) {
        for (const o of [-0.88, 0.88]) {
          const t = (m - (lc + o)) / 0.42;
          dark += Math.exp(-t * t);
        }
        const t2 = (m - lc) / 0.5;
        dark -= 0.22 * Math.exp(-t2 * t2); // slightly lighter between the wheels
      }
      v *= 1 - 0.2 * Math.min(1, Math.max(-0.3, dark));
      for (const [a, b] of spec.shoulders) if (m >= a && m <= b) v *= 1.1;
      const g = rnd();
      v += (g - 0.5) * 20 + (g > 0.965 ? 34 : 0) + (g < 0.03 ? -18 : 0);
      const i = (y * W + x) * 4;
      d[i] = v * 0.99;
      d[i + 1] = v;
      d[i + 2] = v * 1.03;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // patches and cracks
  ctx.globalAlpha = 0.07;
  for (let i = 0; i < 6; i++) {
    const w = 28 + rnd() * 80;
    const h = 60 + rnd() * 160;
    const x = rnd() * W;
    const y = rnd() * H;
    ctx.fillStyle = rnd() < 0.5 ? "#000" : "#fff";
    for (const oy of [0, -H, H]) ctx.fillRect(x, y + oy, w, h);
  }
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = "#0c0c0e";
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) {
    let x = rnd() * W;
    let y = rnd() * H;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const n = 5 + Math.floor(rnd() * 8);
    for (let k = 0; k < n; k++) {
      x += (rnd() - 0.5) * 20;
      y += 8 + rnd() * 22;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return finish(c, true);
}

/** Fine aggregate grain for a bump map, tiles every ~1.2 m. */
export function grainTexture() {
  const { c, ctx } = canvas(256, 256);
  const rnd = mulberry32(11);
  const img = ctx.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) {
    const g = rnd();
    const v = 120 + g * 120 + (g > 0.9 ? 15 : 0);
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return finish(c, false, 4);
}

/** Dry Texas grass: luminance only (vertex colors carry the hue). Repeats every ~6 m. */
export function grassTexture() {
  const { c, ctx } = canvas(512, 512);
  const rnd = mulberry32(21);
  const blot = gridNoise(16, rnd);
  const img = ctx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const v = 175 + (blot(x / 512, y / 512) - 0.5) * 50 + (rnd() - 0.5) * 34;
      const i = (y * 512 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const l = 4 + rnd() * 9;
    const a = -Math.PI / 2 + (rnd() - 0.5) * 1.1;
    ctx.strokeStyle = rnd() < 0.5 ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.2)";
    ctx.lineWidth = 1;
    for (const ox of [0, -512, 512]) {
      ctx.beginPath();
      ctx.moveTo(x + ox, y);
      ctx.lineTo(x + ox + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.stroke();
    }
  }
  return finish(c, true);
}

/** Cast concrete for the median barrier. v repeats every 6 m: the joint is the top row. */
export function concreteTexture() {
  const { c, ctx } = canvas(128, 256);
  const rnd = mulberry32(31);
  const img = ctx.createImageData(128, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 128; x++) {
      const v = 178 + (rnd() - 0.5) * 22 + Math.sin(x * 0.4 + y * 0.03) * 3;
      const i = (y * 128 + x) * 4;
      img.data[i] = v;
      img.data[i + 1] = v * 0.985;
      img.data[i + 2] = v * 0.95;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // water streaks and grime near the base
  for (let i = 0; i < 26; i++) {
    const x = rnd() * 128;
    const y = rnd() * 256;
    const g = ctx.createLinearGradient(0, y, 0, y + 70);
    g.addColorStop(0, "rgba(60,55,45,0)");
    g.addColorStop(0.5, "rgba(60,55,45,0.16)");
    g.addColorStop(1, "rgba(60,55,45,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 2 + rnd() * 5, 70);
  }
  ctx.fillStyle = "rgba(30,28,24,0.55)";
  ctx.fillRect(0, 0, 128, 3);
  ctx.fillStyle = "rgba(50,46,40,0.25)";
  ctx.fillRect(0, 3, 128, 3);
  return finish(c, true, 4);
}
