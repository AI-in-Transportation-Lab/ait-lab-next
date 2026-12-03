import { CanvasTexture, ClampToEdgeWrapping, LinearMipmapLinearFilter, LinearFilter, SRGBColorSpace } from "three";

/*
 * Guide sign faces for the hero highway, drawn on a canvas. Sage panel, dark inset border, the official
 * Interstate shield (MUTCD geometry, public domain) and Overpass for the legends. Overpass descends from
 * Highway Gothic, so the letterforms read as a real freeway sign. Only facts: I-35 runs north to Austin
 * and south to San Antonio through San Marcos, and Texas State University is in San Marcos. No exit
 * numbers and no mileages.
 */

const SIGN = "#798E87";
const SIGN_INK = "#101113";
const FAMILY = "AIT Overpass";
const FONT = `700 SIZEpx "${FAMILY}", Overpass, "Helvetica Neue", Arial, sans-serif`;

const SHIELD_OUTLINE =
  "M300.5,0.5 c34.6757813,10.5830078,71.484375,16.2758789,109.6230469,16.2758789S485.0703125,11.0830078,519.7460938,0.5 C570.3115234,64.4082031,600.5,145.1787109,600.5,233.0004883c0,181.425293-128.8300781,332.7553711-300,367.4995117 c-171.1699219-34.7441406-300-186.0742188-300-367.4995117C0.5,145.1787109,30.6884766,64.4082031,81.2539063,0.5 c34.675293,10.5830078,71.484375,16.2758789,109.6230469,16.2758789S265.8251953,11.0830078,300.5,0.5z";
const SHIELD_BODY =
  "M27.4912109,140.5h546.0175781C581.3320313,170.0141602,585.5,201.0175781,585.5,233.0004883 c0,173.0952148-122.171875,317.6831055-285,352.1811523c-162.8271484-34.4980469-285-179.0859375-285-352.1811523 C15.5,201.0175781,19.6679688,170.0141602,27.4912109,140.5z";
const SHIELD_BAND =
  "M410.1230469,31.7758789c35.9863281,0,70.8574219-4.8774414,103.9746094-14.0161133 C538.1416016,49.9438477,556.9257813,86.2783203,569.1796875,125.5H31.8198242 C44.0742188,86.2783203,62.8583984,49.9438477,86.9023438,17.7597656 c33.1171875,9.1386719,67.987793,14.0161133,103.9746094,14.0161133c38.0390625,0,74.831543-5.4501953,109.6240234-15.6206055 C335.2929688,26.3256836,372.0839844,31.7758789,410.1230469,31.7758789z";

let fontPromise: Promise<void> | null = null;

/** Loads the Overpass Bold file once. Never rejects: after 2.5 s the sign is drawn with the fallback face. */
export function loadSignFont(): Promise<void> {
  if (fontPromise) return fontPromise;
  fontPromise = new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 2500);
    try {
      const url = new URL("../../app/_fonts/Overpass-Bold.ttf", import.meta.url).href;
      const face = new FontFace(FAMILY, `url(${url})`, { weight: "700" });
      face
        .load()
        .then((f) => {
          document.fonts.add(f);
        })
        .catch(() => {})
        .finally(() => {
          clearTimeout(timer);
          resolve();
        });
    } catch {
      clearTimeout(timer);
      resolve();
    }
  });
  return fontPromise;
}

type Ctx = CanvasRenderingContext2D;

const font = (size: number) => FONT.replace("SIZE", String(Math.round(size)));

function setSpacing(ctx: Ctx, px: number) {
  (ctx as Ctx & { letterSpacing?: string }).letterSpacing = `${px}px`;
}

/** Draws text at the largest size up to `size` that fits `maxW`. Returns the size used. */
function fitText(ctx: Ctx, text: string, x: number, y: number, maxW: number, size: number, align: CanvasTextAlign = "left") {
  let s = size;
  ctx.font = font(s);
  const w = ctx.measureText(text).width;
  if (w > maxW) {
    s = Math.floor((s * maxW) / w);
    ctx.font = font(s);
  }
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
  return s;
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function panel(ctx: Ctx, w: number, h: number) {
  // Fill to the very edge of the canvas, so filtering never pulls in anything dark. Then a faint sheen
  // from the sign lighting and an inset border.
  ctx.fillStyle = SIGN;
  ctx.fillRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "rgba(255,255,255,0.08)");
  g.addColorStop(0.5, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(0,0,0,0.10)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const inset = h * 0.052;
  roundRect(ctx, inset, inset, w - inset * 2, h - inset * 2, h * 0.045);
  ctx.strokeStyle = SIGN_INK;
  ctx.lineWidth = h * 0.017;
  ctx.stroke();
}

/** Cardinal direction plate above a shield: white plate, black legend. */
function plate(ctx: Ctx, cx: number, top: number, w: number, h: number, label: string) {
  roundRect(ctx, cx - w / 2, top, w, h, h * 0.16);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = h * 0.05;
  ctx.strokeStyle = "#000000";
  ctx.stroke();
  ctx.fillStyle = "#000000";
  ctx.textBaseline = "alphabetic";
  setSpacing(ctx, h * 0.03);
  fitText(ctx, label, cx, top + h * 0.74, w * 0.88, h * 0.76, "center");
  setSpacing(ctx, 0);
}

/** The Interstate shield, two digits, from the MUTCD geometry. `size` is its width and height. */
function shield(ctx: Ctx, cx: number, top: number, size: number, num: string) {
  const s = size / 601;
  ctx.save();
  ctx.translate(cx - size / 2, top);
  ctx.scale(s, s);
  const outline = new Path2D(SHIELD_OUTLINE);
  ctx.fillStyle = "#ffffff";
  ctx.fill(outline);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = "#000000";
  ctx.stroke(outline);
  ctx.fillStyle = "#003F87";
  ctx.fill(new Path2D(SHIELD_BODY));
  ctx.fillStyle = "#AF1E2D";
  ctx.fill(new Path2D(SHIELD_BAND));
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "alphabetic";
  setSpacing(ctx, 3);
  fitText(ctx, "INTERSTATE", 300.5, 99, 470, 78, "center");
  setSpacing(ctx, 0);
  ctx.save();
  // Series D digits are taller than Overpass, so stretch them a little.
  ctx.translate(300.5, 500);
  ctx.scale(1, 1.14);
  fitText(ctx, num, 0, 0, 400, 330, "center");
  ctx.restore();
  ctx.restore();
}

/** Shield with its cardinal plate. Returns the total height used. */
function routeMarker(ctx: Ctx, cx: number, top: number, size: number, label: string) {
  const plateH = size * 0.19;
  plate(ctx, cx, top, size * 0.9, plateH, label);
  const gap = size * 0.04;
  shield(ctx, cx, top + plateH + gap, size, "35");
  return plateH + gap + size;
}

/** Guide sign arrow, drawn pointing up and rotated. 0 = up, -90 = left, 135 = down and right. */
function arrow(ctx: Ctx, cx: number, cy: number, size: number, deg: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((deg * Math.PI) / 180);
  const hw = size * 0.13;
  const head = size * 0.38;
  const half = size / 2;
  ctx.beginPath();
  ctx.moveTo(0, -half);
  ctx.lineTo(size * 0.36, -half + head * 1.15);
  ctx.lineTo(hw, -half + head * 1.15);
  ctx.lineTo(hw, half);
  ctx.lineTo(-hw, half);
  ctx.lineTo(-hw, -half + head * 1.15);
  ctx.lineTo(-size * 0.36, -half + head * 1.15);
  ctx.closePath();
  ctx.fillStyle = SIGN_INK;
  ctx.fill();
  ctx.restore();
}

export type SignId = "route" | "austin" | "sanAntonio" | "advance" | "exit";

export type SignDef = {
  id: SignId;
  /** Canvas size in pixels. */
  px: [number, number];
  draw: (ctx: Ctx, w: number, h: number) => void;
};

const WIDE: [number, number] = [2048, 896];
const TALL: [number, number] = [1536, 1056];

export const SIGNS: Record<SignId, SignDef> = {
  // I-35 North, San Marcos.
  route: {
    id: "route",
    px: WIDE,
    draw(ctx, w, h) {
      panel(ctx, w, h);
      const size = h * 0.6;
      const used = size + size * 0.19 + size * 0.04;
      routeMarker(ctx, w * 0.185, (h - used) / 2, size, "NORTH");
      ctx.fillStyle = SIGN_INK;
      ctx.textBaseline = "alphabetic";
      fitText(ctx, "San Marcos", w * 0.36, h * 0.6, w * 0.45, h * 0.3, "left");
      arrow(ctx, w * 0.89, h * 0.5, h * 0.46, 0);
    },
  },
  austin: {
    id: "austin",
    px: TALL,
    draw(ctx, w, h) {
      panel(ctx, w, h);
      const size = h * 0.4;
      const used = size + size * 0.19 + size * 0.04;
      routeMarker(ctx, w * 0.3, h * 0.15, size, "NORTH");
      void used;
      arrow(ctx, w * 0.72, h * 0.15 + used / 2, h * 0.4, 0);
      ctx.fillStyle = SIGN_INK;
      ctx.textBaseline = "alphabetic";
      fitText(ctx, "Austin", w / 2, h * 0.85, w * 0.8, h * 0.22, "center");
    },
  },
  sanAntonio: {
    id: "sanAntonio",
    px: TALL,
    draw(ctx, w, h) {
      panel(ctx, w, h);
      const size = h * 0.4;
      const used = size + size * 0.19 + size * 0.04;
      routeMarker(ctx, w * 0.3, h * 0.15, size, "SOUTH");
      arrow(ctx, w * 0.72, h * 0.15 + used / 2, h * 0.4, -90);
      ctx.fillStyle = SIGN_INK;
      ctx.textBaseline = "alphabetic";
      fitText(ctx, "San Antonio", w / 2, h * 0.85, w * 0.8, h * 0.22, "center");
    },
  },
  // Advance sign for the university.
  advance: {
    id: "advance",
    px: WIDE,
    draw(ctx, w, h) {
      panel(ctx, w, h);
      ctx.fillStyle = SIGN_INK;
      ctx.textBaseline = "alphabetic";
      const maxW = w * 0.56;
      fitText(ctx, "Texas State", w * 0.075, h * 0.4, maxW, h * 0.27, "left");
      fitText(ctx, "University", w * 0.075, h * 0.68, maxW, h * 0.27, "left");
      fitText(ctx, "Next exit", w * 0.075, h * 0.87, maxW, h * 0.13, "left");
      const size = h * 0.6;
      const used = size + size * 0.19 + size * 0.04;
      routeMarker(ctx, w * 0.82, (h - used) / 2, size, "NORTH");
    },
  },
  // Exit gore sign.
  exit: {
    id: "exit",
    px: WIDE,
    draw(ctx, w, h) {
      panel(ctx, w, h);
      // Exit tab.
      const tabW = w * 0.15;
      const tabH = h * 0.17;
      const tx = w * 0.075;
      const ty = h * 0.13;
      roundRect(ctx, tx, ty, tabW, tabH, tabH * 0.2);
      ctx.fillStyle = SIGN_INK;
      ctx.fill();
      ctx.lineWidth = h * 0.011;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.textBaseline = "alphabetic";
      setSpacing(ctx, h * 0.006);
      fitText(ctx, "EXIT", tx + tabW / 2, ty + tabH * 0.74, tabW * 0.8, tabH * 0.62, "center");
      setSpacing(ctx, 0);
      ctx.fillStyle = SIGN_INK;
      const maxW = w * 0.56;
      fitText(ctx, "Texas State", w * 0.075, h * 0.6, maxW, h * 0.27, "left");
      fitText(ctx, "University", w * 0.075, h * 0.87, maxW, h * 0.27, "left");
      arrow(ctx, w * 0.84, h * 0.5, h * 0.62, 135);
    },
  },
};

/** One canvas texture per sign, drawn once the font is available. Crisp at distance: mipmaps plus anisotropy. */
export function makeSignTexture(def: SignDef, anisotropy: number): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = def.px[0];
  canvas.height = def.px[1];
  const ctx = canvas.getContext("2d")!;
  def.draw(ctx, canvas.width, canvas.height);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.wrapS = tex.wrapT = ClampToEdgeWrapping;
  tex.premultiplyAlpha = false;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}
