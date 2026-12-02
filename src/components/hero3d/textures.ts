import { CanvasTexture, LinearFilter, SRGBColorSpace } from "three";

function make(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  draw(ctx);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

/** Soft round falloff, white at the center, transparent at the edge. */
export function radialTexture() {
  return make(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,0.55)");
    g.addColorStop(0.6, "rgba(255,255,255,0.14)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}

/** Greyscale ramp for alphaMap (green channel): 1 at the base, 0 at the top. */
export function columnTexture() {
  return make(8, 128, (c) => {
    const g = c.createLinearGradient(0, 128, 0, 0);
    g.addColorStop(0, "rgb(255,255,255)");
    g.addColorStop(0.3, "rgb(190,190,190)");
    g.addColorStop(0.7, "rgb(70,70,70)");
    g.addColorStop(1, "rgb(0,0,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 8, 128);
  });
}

/** Faint warm band at the horizon. */
export function horizonTexture() {
  return make(8, 128, (c) => {
    const g = c.createLinearGradient(0, 128, 0, 0);
    g.addColorStop(0, "rgba(255,255,255,0.0)");
    g.addColorStop(0.45, "rgba(255,255,255,0.9)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 8, 128);
  });
}
