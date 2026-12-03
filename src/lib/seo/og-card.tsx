import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { MARK_PATH } from "@/components/site/logo";
import teamSocialCrops from "@/data/team-social-crops.json";
import { siteUrl } from "./site";
import { WIDTHS } from "./og-metrics";

/* ------------------------------------------------------------------------------------------------
 * Social cards, 1200 x 630 PNG, "Highway at night".
 *   home     hero night scene, I-35 shield
 *   section  sage guide sign, the section is the destination
 *   project  route shield, title, sponsor, dates, status
 *   story    paper title, authors, venue, framed figure
 *   news     headline, date, lead photo
 *   person   portrait, name, role
 * Everything is drawn with Satori-safe CSS (flex only) and inline SVG shapes. Text is always HTML,
 * never SVG <text>, because Satori rasterizes inline SVG without access to the fonts.
 * ---------------------------------------------------------------------------------------------- */

export const OG_SIZE = { width: 1200, height: 630 } as const;
export const OG_CONTENT_TYPE = "image/png";

const BG = "#0C0D0F";
const SURFACE = "#15171A";
const INK = "#F3F2ED";
const INK_2 = "#B3B6BB";
const INK_3 = "#868B93";
const LINE = "#2A2D32";
const PAINT = "#FFC72C";
const ON_PAINT = "#101113";
const SIGN = "#798E87";
const SIGN_INK = "#101113";
const ONGOING = "#6FCF8F";

const PAD = 64;

/* ---------- fonts ---------- */

const fontDir = join(process.cwd(), "src/app/_fonts");
const fontsPromise = Promise.all([
  readFile(join(fontDir, "BarlowCondensed-Bold.ttf")),
  readFile(join(fontDir, "Overpass-SemiBold.ttf")),
  readFile(join(fontDir, "Overpass-Bold.ttf")),
  readFile(join(fontDir, "OverpassMono-Medium.ttf")),
]);

async function fonts() {
  const [barlow, semi, bold, mono] = await fontsPromise;
  return [
    { name: "Barlow", data: barlow, weight: 700 as const, style: "normal" as const },
    { name: "Overpass", data: semi, weight: 600 as const, style: "normal" as const },
    { name: "Overpass", data: bold, weight: 700 as const, style: "normal" as const },
    { name: "Mono", data: mono, weight: 500 as const, style: "normal" as const },
  ];
}

const DISPLAY = "Barlow";
const SANS = "Overpass";
const MONO = "Mono";

/* ---------- text fitting ---------- */

function charWidth(ch: string, font: "barlow" | "overpass"): number {
  const code = ch.charCodeAt(0);
  if (code >= 32 && code <= 126) return WIDTHS[font][code - 32];
  return font === "barlow" ? 0.5 : 0.6;
}

function textWidth(text: string, size: number, font: "barlow" | "overpass", tracking = 0): number {
  let w = 0;
  for (const ch of text) w += (charWidth(ch, font) + tracking) * size;
  return w;
}

/** Greedy word wrap, the same way a browser breaks lines. Words wider than the box count as extra lines. */
function countLines(text: string, size: number, boxW: number, font: "barlow" | "overpass", tracking = 0): number {
  const words = text.split(/\s+/).filter(Boolean);
  const space = (charWidth(" ", font) + tracking) * size;
  let lines = 1;
  let x = 0;
  for (const word of words) {
    const w = textWidth(word, size, font, tracking) * 1.02;
    if (w > boxW) {
      // Overlong word: Satori breaks it by character.
      const extra = Math.ceil(w / boxW) - 1;
      lines += x > 0 ? extra + 1 : extra;
      x = w - extra * boxW;
      continue;
    }
    if (x === 0) x = w;
    else if (x + space + w <= boxW) x += space + w;
    else {
      lines++;
      x = w;
    }
  }
  return lines;
}

type Fit = { size: number; lines: number };

/** Largest size that keeps the title inside the box, in at most `maxLines` lines. */
function fitTitle(
  text: string,
  o: { boxW: number; boxH: number; maxLines: number; max: number; min: number; lh: number; tracking?: number },
): Fit {
  const tracking = o.tracking ?? 0;
  for (let size = o.max; size >= o.min; size -= 2) {
    const lines = countLines(text, size, o.boxW, "barlow", tracking);
    if (lines <= o.maxLines && lines * size * o.lh <= o.boxH) return { size, lines };
  }
  return { size: o.min, lines: Math.min(o.maxLines, countLines(text, o.min, o.boxW, "barlow", tracking)) };
}

/** Same for sans body copy. */
function fitSans(
  text: string,
  o: { boxW: number; maxLines: number; max: number; min: number },
): number {
  for (let size = o.max; size >= o.min; size -= 1) {
    if (countLines(text, size, o.boxW, "overpass") <= o.maxLines) return size;
  }
  return o.min;
}

/* ---------- images ---------- */

type Pic = { src: string; width: number; height: number };
type FocalPoint = { x: number; y: number };
const picCache = new Map<string, Pic>();

/**
 * Read an image from /public, resize it with sharp and return a JPEG data URI that Satori can decode
 * (WebP is not reliably supported). `fit: "inside"` returns the real resized size.
 */
async function loadPic(
  publicPath: string | undefined,
  w: number,
  h: number,
  opts: {
    fit?: "cover" | "inside";
    position?: string;
    squareFocus?: FocalPoint;
    quality?: number;
    flatten?: string;
  } = {},
): Promise<Pic | undefined> {
  if (!publicPath || !publicPath.startsWith("/")) return undefined;
  const focus = opts.squareFocus;
  const key = `${publicPath}|${w}|${h}|${opts.fit ?? "cover"}|${opts.position ?? ""}|${focus?.x ?? ""}|${focus?.y ?? ""}`;
  const hit = picCache.get(key);
  if (hit) return hit;
  try {
    let file = publicPath;
    try {
      file = decodeURI(publicPath);
    } catch {
      /* keep raw */
    }
    const input = await readFile(join(process.cwd(), "public", file));
    const image = sharp(input);
    if (focus) {
      const { width, height } = await image.metadata();
      const x = Math.round(width * focus.x);
      const y = Math.round(height * focus.y);
      // Keep the widest square centered on the face, with room for the circular mask.
      const half = Math.min(x, y, width - x, height - y);
      if (half > 0) image.extract({ left: x - half, top: y - half, width: half * 2, height: half * 2 });
    }
    const { data, info } = await image
      .flatten({ background: opts.flatten ?? SURFACE })
      .resize(w, h, { fit: opts.fit ?? "cover", position: opts.position ?? "attention" })
      .jpeg({ quality: opts.quality ?? 80, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });
    const pic = { src: `data:image/jpeg;base64,${data.toString("base64")}`, width: info.width, height: info.height };
    picCache.set(key, pic);
    return pic;
  } catch {
    return undefined;
  }
}

/* ---------- shared pieces ---------- */

function Mark({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="2 2 28 28">
      <path d={MARK_PATH} fill={color} />
    </svg>
  );
}

/** The consistent corner: mark, "AIT Lab", "Texas State University". */
function Brand({ scale = 1 }: { scale?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      <Mark size={52 * scale} color={PAINT} />
      <div style={{ display: "flex", flexDirection: "column", marginLeft: 14 * scale }}>
        <div
          style={{
            display: "flex",
            fontFamily: DISPLAY,
            fontWeight: 700,
            fontSize: 34 * scale,
            lineHeight: 1,
            color: INK,
            letterSpacing: "0.01em",
          }}
        >
          AIT Lab
        </div>
        <div
          style={{
            display: "flex",
            fontFamily: SANS,
            fontWeight: 600,
            fontSize: 19 * scale,
            lineHeight: 1,
            color: INK_2,
            marginTop: 6 * scale,
          }}
        >
          Texas State University
        </div>
      </div>
    </div>
  );
}

function host(path: string): string {
  // Only the first path segment: long detail slugs would run into the brand.
  path = "/" + (path.split("/").filter(Boolean)[0] ?? "");
  let h = siteUrl;
  try {
    h = new URL(siteUrl).host;
  } catch {
    /* keep raw */
  }
  return `${h}${path === "/" ? "" : path}`.replace(/\/$/, "");
}

function Address({ path, color = INK_3 }: { path: string; color?: string }) {
  return (
    <div style={{ display: "flex", fontFamily: MONO, fontWeight: 500, fontSize: 21, color }}>
      {host(path)}
    </div>
  );
}

/** Dashed lane paint: n dashes of 44 x 8 with 28 gaps. */
function Dashes({ width, color = PAINT, h = 8 }: { width: number; color?: string; h?: number }) {
  const count = Math.floor((width + 28) / 72);
  return (
    <div style={{ display: "flex", width, justifyContent: "space-between" }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} style={{ width: 44, height: h, background: color }} />
      ))}
    </div>
  );
}

/* ---------- route shield (geometry copied from components/ui/route-shield.tsx) ---------- */

const STANDARD = {
  w: 601,
  h: 601,
  outline:
    "M300.5,0.5c34.6757813,10.5830078,71.484375,16.2758789,109.6230469,16.2758789S485.0703125,11.0830078,519.7460938,0.5C570.3115234,64.4082031,600.5,145.1787109,600.5,233.0004883c0,181.425293-128.8300781,332.7553711-300,367.4995117c-171.1699219-34.7441406-300-186.0742188-300-367.4995117C0.5,145.1787109,30.6884766,64.4082031,81.2539063,0.5c34.675293,10.5830078,71.484375,16.2758789,109.6230469,16.2758789S265.8251953,11.0830078,300.5,0.5z",
  body: "M27.4912109,140.5h546.0175781C581.3320313,170.0141602,585.5,201.0175781,585.5,233.0004883c0,173.0952148-122.171875,317.6831055-285,352.1811523c-162.8271484-34.4980469-285-179.0859375-285-352.1811523C15.5,201.0175781,19.6679688,170.0141602,27.4912109,140.5z",
  band: "M410.1230469,31.7758789c35.9863281,0,70.8574219-4.8774414,103.9746094-14.0161133C538.1416016,49.9438477,556.9257813,86.2783203,569.1796875,125.5H31.8198242C44.0742188,86.2783203,62.8583984,49.9438477,86.9023438,17.7597656c33.1171875,9.1386719,67.987793,14.0161133,103.9746094,14.0161133c38.0390625,0,74.831543-5.4501953,109.6240234-15.6206055C335.2929688,26.3256836,372.0839844,31.7758789,410.1230469,31.7758789z",
  bandY: 74,
  bandW: 430,
  bodyY: 352,
  bodyW: 410,
};

const WIDE = {
  w: 750,
  h: 600,
  outline:
    "M38.915039,0C92.236328,15.525391,148.625,23.849609,206.95801,23.849609C265.29053,23.849609,321.6792,15.525391,375,0.0004883C428.32031,15.525391,484.70898,23.849609,543.04199,23.849609C601.375,23.849609,657.76367,15.525391,711.08398,0C736.06445,54.121094,750,114.3877,750,177.90918C750,395.71777,586.16016,575.25391,375,599.99902C163.83887,575.25391,0,395.71777,0,177.90918C0,114.3877,13.935059,54.121094,38.915039,0z",
  body: "M15,177.90918C15,165.12744,15.584961,152.48242,16.729004,139.99902L733.27051,139.99902C734.41504,152.48242,735,165.12744,735,177.90918C735,387.42285,577.85547,560.22852,375,584.89062C172.14453,560.22852,15,387.42285,15,177.90918z",
  band: "M47.37793,17.942871C98.270019,31.578125,151.76562,38.849121,206.95996,38.849121C265.2207,38.849121,321.58936,30.748047,375,15.611328C428.41113,30.748047,484.7793,38.849121,543.04004,38.849121C598.23438,38.849121,651.73047,31.578613,702.62109,17.942871C716.88281,51.567383,726.78516,87.489258,731.61719,124.99902L18.381836,124.99902C23.214844,87.489258,33.116211,51.567383,47.37793,17.942871z",
  bandY: 72,
  bandW: 560,
  bodyY: 356,
  bodyW: 540,
};

/** Split a long number onto two lines at the separator nearest the middle. */
function splitLines(text: string): string[] {
  if (text.length <= 8) return [text];
  const mid = text.length / 2;
  let best = -1;
  for (let i = 1; i < text.length - 1; i++) {
    if ("-/. ".includes(text[i]!) && (best < 0 || Math.abs(i + 0.5 - mid) < Math.abs(best + 0.5 - mid))) best = i;
  }
  if (best < 0) best = Math.floor(mid) - 1;
  return [text.slice(0, best + 1).trimEnd(), text.slice(best + 1).trimStart()];
}

type ShieldProps = {
  number?: string | null;
  initials?: string;
  band?: string;
  /** Authentic Interstate colors (blue body, red band) instead of the site's dark body and yellow band. */
  authentic?: boolean;
  /** Pixel height. The shield is as wide as the standard or wide proportion needs. */
  height: number;
};

function shieldMetrics(p: Pick<ShieldProps, "number" | "initials">) {
  const blank = !p.number;
  const text = (blank ? (p.initials ?? "").slice(0, 4) : p.number!).trim().toUpperCase();
  const g = text.length >= 4 ? WIDE : STANDARD;
  return { blank, text, g };
}

function Shield({ number, initials, band, authentic, height }: ShieldProps) {
  const { blank, text, g } = shieldMetrics({ number, initials });
  const s = height / g.h;
  const width = Math.round(g.w * s);
  const lines = splitLines(text);
  const two = lines.length === 2;
  const longest = Math.max(...lines.map((l) => l.length), 1);
  // Barlow Condensed 700 averages about 0.47em per digit or capital.
  const fs = Math.min(two ? g.h * 0.25 : g.h * 0.49, g.bodyW / (longest * 0.49));
  const lineGap = fs * 0.98;
  const centers = two ? [g.bodyY - lineGap / 2, g.bodyY + lineGap / 2] : [g.bodyY];

  const bodyFill = blank ? "#2A2D32" : authentic ? "#003F87" : "#15171A";
  const bodyInk = blank ? INK_2 : "#FFFFFF";
  const bandFill = blank ? "#6B7078" : authentic ? "#AF1E2D" : PAINT;
  const bandInk = authentic ? "#FFFFFF" : ON_PAINT;
  const bandText = (band ?? "").trim().toUpperCase().slice(0, 12);
  const bandFs = Math.min(g.h * 0.145, g.bandW / (Math.max(bandText.length, 1) * 0.5));

  const label = (centerY: number, size: number, color: string, content: string, tracking = 0) => (
    <div
      key={`${content}-${centerY}`}
      style={{
        position: "absolute",
        left: 0,
        width,
        top: centerY * s - (size * s) / 2,
        height: size * s,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: DISPLAY,
        fontWeight: 700,
        fontSize: size * s,
        lineHeight: 1,
        letterSpacing: tracking * s,
        color,
      }}
    >
      {content}
    </div>
  );

  // Barlow's digits sit a little low in a line-height 1 box, so nudge by a few percent of the size.
  const nudge = -0.045;
  return (
    <div style={{ display: "flex", position: "relative", width, height }}>
      <svg width={width} height={height} viewBox={`0 0 ${g.w} ${g.h}`} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={g.outline} fill="#FFFFFF" fillOpacity={blank ? 0.7 : 1} stroke="#101113" strokeWidth={blank ? 0 : 1.2} />
        <path d={g.body} fill={bodyFill} />
        <path d={g.band} fill={bandFill} />
      </svg>
      {bandText && !blank ? label(g.bandY + bandFs * nudge, bandFs, bandInk, bandText, bandFs * 0.04) : null}
      {lines.map((l, i) => label(centers[i]! + fs * nudge, fs, bodyInk, l))}
    </div>
  );
}

/* ---------- card shell ---------- */

function Frame({ children, bg = BG }: { children: React.ReactNode; bg?: string }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        background: bg,
        fontFamily: SANS,
        color: INK,
      }}
    >
      {children}
    </div>
  );
}

/** Run a render function, then shrink the PNG with a palette when photos make it heavy. */
async function finish(element: React.ReactElement, palette: boolean): Promise<Response> {
  const res = new ImageResponse(element, { ...OG_SIZE, fonts: await fonts() });
  const headers = { "content-type": OG_CONTENT_TYPE, "cache-control": "public, max-age=31536000, immutable" };
  if (!palette) return new Response(await res.arrayBuffer(), { headers });
  const buf = Buffer.from(await res.arrayBuffer());
  const out = await sharp(buf).png({ palette: true, quality: 92, dither: 1, effort: 7, compressionLevel: 9 }).toBuffer();
  return new Response(new Uint8Array(out), { headers });
}

function Pill({ children, color, border, bg }: { children: React.ReactNode; color: string; border: string; bg?: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        height: 44,
        padding: "0 20px",
        borderRadius: 22,
        border: `2px solid ${border}`,
        background: bg ?? "transparent",
        color,
        fontFamily: SANS,
        fontWeight: 700,
        fontSize: 22,
      }}
    >
      {children}
    </div>
  );
}

/* ==================================================================================================
 * Home
 * ================================================================================================ */

/** The 8x8 Bayer matrix, as thresholds in 0..1. Same ordered dither as the dithered home hero. */
const BAYER8 = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
  3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
].map((v) => (v + 0.5) / 64);

const hexRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/**
 * The home hero's aerial intersection as a two-tone ordered dither in ink on the page color, drawn here with
 * sharp so the card matches the live hero. The plan fills the right side and dissolves toward the headline on
 * the left; grains are 3 px so they survive the scaling social sites apply.
 */
async function loadHomeBackdrop(): Promise<Pic | undefined> {
  try {
    const cell = 3;
    const w = Math.ceil(1200 / cell);
    const h = Math.ceil(630 / cell);
    const input = await readFile(join(process.cwd(), "public", "images/hero/dither-intersection.webp"));
    // The whole plan at full height, set against the right edge; the intersection lands in the right third.
    const plan = await sharp(input).grayscale().resize({ height: h }).raw().toBuffer({ resolveWithObject: true });
    const pw = plan.info.width;
    const pc = plan.info.channels;
    const gray = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const sx = x - (w - pw);
        gray[y * w + x] = sx >= 0 && sx < pw ? plan.data[(y * pw + sx) * pc] : 0;
      }
    }
    const ink = hexRgb(INK);
    const bg = hexRgb(BG);
    const out = Buffer.alloc(w * h * 3);
    const smooth = (a: number, b: number, x: number) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        // Contrast lift, then fade out toward the text on the left (and a little under the brand line).
        let lum = Math.min(1, Math.max(0, (gray[i] / 255 - 0.3) * 1.9));
        lum *= smooth(0.56, 0.72, x / w);
        const on = lum > BAYER8[(y % 8) * 8 + (x % 8)];
        const c = on ? ink : bg;
        out[i * 3] = c[0];
        out[i * 3 + 1] = c[1];
        out[i * 3 + 2] = c[2];
      }
    }
    const png = await sharp(out, { raw: { width: w, height: h, channels: 3 } })
      .resize(w * cell, h * cell, { kernel: "nearest" })
      .extract({ left: 0, top: 0, width: 1200, height: 630 })
      .png({ palette: true, colors: 4 })
      .toBuffer();
    return { src: `data:image/png;base64,${png.toString("base64")}`, width: 1200, height: 630 };
  } catch {
    return undefined;
  }
}

export async function renderHomeCard() {
  const hero = await loadHomeBackdrop();
  return finish(
    <Frame>
      {hero ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={hero.src} width={1200} height={630} alt="" style={{ position: "absolute", left: 0, top: 0 }} />
      ) : null}
      <div style={{ position: "absolute", left: PAD, top: 58, display: "flex" }}>
        <Brand />
      </div>
      <div
        style={{
          position: "absolute",
          left: PAD,
          top: 222,
          display: "flex",
          flexDirection: "column",
          fontFamily: DISPLAY,
          fontWeight: 700,
          fontSize: 136,
          lineHeight: 0.9,
          letterSpacing: "-0.01em",
          color: INK,
        }}
      >
        <div style={{ display: "flex" }}>AI for every</div>
        <div style={{ display: "flex" }}>way we move</div>
      </div>
      <div style={{ position: "absolute", left: PAD, bottom: 56, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", marginBottom: 26 }}>
          <Dashes width={284} />
        </div>
        <div style={{ display: "flex", fontFamily: SANS, fontWeight: 600, fontSize: 30, color: INK_2 }}>
          Artificial Intelligence in Transportation Lab
        </div>
      </div>
    </Frame>,
    true,
  );
}

/* ==================================================================================================
 * Section (guide sign)
 * ================================================================================================ */

export type SectionCardInput = {
  /** The destination: the section name. */
  title: string;
  /** One supporting line, from the data. */
  line?: string;
  /** Page path for the address line, "/projects". */
  path: string;
};

function Arrow({ size, color }: { size: number; color: string }) {
  // Bold guide-sign arrow pointing straight ahead.
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <path d="M50 4 L92 52 H64 V96 H36 V52 H8 Z" fill={color} />
    </svg>
  );
}

export async function renderSectionCard({ title, line, path }: SectionCardInput) {
  const W = 1088 - 28 - 2 * 5 - 2 * 52; // panel width minus inset, border and padding
  const textW = W - 200; // room for the arrow
  const fit = fitTitle(title, { boxW: textW, boxH: 200, maxLines: 2, max: 208, min: 96, lh: 0.92 });
  const lineSize = line ? fitSans(line, { boxW: textW, maxLines: 2, max: 38, min: 28 }) : 0;
  return finish(
    <Frame>
      {/* Sign panel */}
      <div
        style={{
          position: "absolute",
          left: 56,
          top: 56,
          width: 1088,
          height: 420,
          display: "flex",
          background: SIGN,
          borderRadius: 14,
          padding: 14,
        }}
      >
        <div
          style={{
            display: "flex",
            flex: 1,
            border: `5px solid ${SIGN_INK}`,
            borderRadius: 8,
            padding: "0 52px",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", width: textW }}>
            <div
              style={{
                display: "block",
                lineClamp: 2,
                fontFamily: DISPLAY,
                fontWeight: 700,
                fontSize: fit.size,
                lineHeight: 0.92,
                letterSpacing: "-0.005em",
                color: SIGN_INK,
              }}
            >
              {title}
            </div>
            {line ? (
              <div
                style={{
                  display: "block",
                  lineClamp: 2,
                  marginTop: 22,
                  fontFamily: SANS,
                  fontWeight: 700,
                  fontSize: lineSize,
                  lineHeight: 1.25,
                  color: SIGN_INK,
                }}
              >
                {line}
              </div>
            ) : null}
          </div>
          <Arrow size={150} color={SIGN_INK} />
        </div>
      </div>
      {/* Sign posts */}
      <div style={{ position: "absolute", left: 220, top: 476, width: 16, height: 36, background: "#2A2D32", display: "flex" }} />
      <div style={{ position: "absolute", left: 964, top: 476, width: 16, height: 36, background: "#2A2D32", display: "flex" }} />
      {/* Footer */}
      <div style={{ position: "absolute", left: PAD, bottom: 48, display: "flex" }}>
        <Brand />
      </div>
      <div style={{ position: "absolute", right: PAD, bottom: 64, display: "flex" }}>
        <Address path={path} />
      </div>
      <div style={{ position: "absolute", left: 0, bottom: 0, width: 1200, height: 10, display: "flex", background: SURFACE }} />
    </Frame>,
    false,
  );
}

/* ==================================================================================================
 * Project
 * ================================================================================================ */

export type ProjectCardInput = {
  number: string | null;
  title: string;
  sponsor: string;
  /** "Sep 2026 to Aug 2030" */
  range: string;
  status: "ongoing" | "completed";
  /** Short uppercase label for the shield band, or undefined. */
  band?: string;
  /** Initials for the blank shield. */
  initials: string;
  path: string;
};

export async function renderProjectCard(p: ProjectCardInput) {
  const colX = PAD + 396;
  const colW = 1200 - colX - PAD;
  const fit = fitTitle(p.title, { boxW: colW, boxH: 270, maxLines: 4, max: 88, min: 44, lh: 1.0, tracking: -0.005 });
  const { g } = shieldMetrics({ number: p.number, initials: p.initials });
  // Standard shield is 1:1, wide is 1.25:1. Both fit a 380 px column.
  const shieldH = g === WIDE ? 304 : 380;
  const ongoing = p.status === "ongoing";
  const meta = [p.sponsor === "Other" ? "" : p.sponsor, p.range].filter(Boolean);
  return finish(
    <Frame>
      {/* Lane paint along the bottom edge */}
      <div style={{ position: "absolute", left: 0, bottom: 0, width: 1200, height: 10, display: "flex", background: SURFACE }} />
      <div style={{ position: "absolute", left: PAD, top: 62 + (380 - shieldH) / 2, display: "flex" }}>
        <Shield number={p.number} initials={p.initials} band={p.band} authentic height={shieldH} />
      </div>
      <div style={{ position: "absolute", left: colX, top: 62, width: colW, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex" }}>
          {ongoing ? (
            <Pill color={ONGOING} border="#2F5D3F">
              <div style={{ display: "flex", width: 12, height: 12, borderRadius: 6, background: ONGOING, marginRight: 12 }} />
              Ongoing
            </Pill>
          ) : (
            <Pill color={INK_2} border={LINE}>
              <div style={{ display: "flex", width: 12, height: 12, borderRadius: 6, background: INK_2, marginRight: 12 }} />
              Completed
            </Pill>
          )}
        </div>
        <div
          style={{
            display: "block",
            lineClamp: 4,
            marginTop: 26,
            fontFamily: DISPLAY,
            fontWeight: 700,
            fontSize: fit.size,
            lineHeight: 1.0,
            letterSpacing: "-0.005em",
            color: INK,
          }}
        >
          {p.title}
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 26 }}>
          {meta.map((m, i) => (
            <div
              key={m}
              style={{
                display: "flex",
                fontFamily: i === 0 && meta.length > 1 ? SANS : MONO,
                fontWeight: i === 0 && meta.length > 1 ? 700 : 500,
                fontSize: i === 0 && meta.length > 1 ? 30 : 24,
                color: i === 0 && meta.length > 1 ? PAINT : INK_2,
                marginTop: i === 0 ? 0 : 6,
              }}
            >
              {m}
            </div>
          ))}
        </div>
      </div>
      <div style={{ position: "absolute", left: PAD, bottom: 48, display: "flex" }}>
        <Brand />
      </div>
      <div style={{ position: "absolute", right: PAD, bottom: 64, display: "flex" }}>
        <Address path={p.path} />
      </div>
    </Frame>,
    false,
  );
}

/* ==================================================================================================
 * Paper story
 * ================================================================================================ */

export type StoryCardInput = {
  title: string;
  authors: string[];
  venue: string;
  year: number | string;
  image?: string;
  path: string;
};

function authorLine(names: string[]): string {
  if (names.length <= 3) return names.join(", ");
  return `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`;
}

export async function renderStoryCard(s: StoryCardInput) {
  const FRAME_W = 380;
  const FRAME_H = 400;
  const pic = await loadPic(s.image, FRAME_W - 24, FRAME_H - 24, { fit: "inside", quality: 82, flatten: "#FFFFFF" });
  const textW = pic ? 1200 - 2 * PAD - FRAME_W - 56 : 1200 - 2 * PAD;
  const fit = fitTitle(s.title, { boxW: textW, boxH: 224, maxLines: 4, max: 84, min: 42, lh: 1.0, tracking: -0.005 });
  const authors = authorLine(s.authors);
  const aSize = authors ? fitSans(authors, { boxW: textW, maxLines: 2, max: 28, min: 22 }) : 0;
  const venue = [s.venue, s.year ? String(s.year) : ""].filter(Boolean).join("  ");
  return finish(
    <Frame>
      <div style={{ position: "absolute", left: PAD, top: 62, width: textW, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex" }}>
          <Pill color={ON_PAINT} border={PAINT} bg={PAINT}>
            Paper story
          </Pill>
        </div>
        <div
          style={{
            display: "block",
            lineClamp: 4,
            marginTop: 26,
            fontFamily: DISPLAY,
            fontWeight: 700,
            fontSize: fit.size,
            lineHeight: 1.0,
            letterSpacing: "-0.005em",
            color: INK,
          }}
        >
          {s.title}
        </div>
        {authors ? (
          <div
            style={{
              display: "block",
              lineClamp: 2,
              marginTop: 24,
              fontFamily: SANS,
              fontWeight: 600,
              fontSize: aSize,
              lineHeight: 1.25,
              color: INK_2,
            }}
          >
            {authors}
          </div>
        ) : null}
        {venue ? (
          <div
            style={{
              display: "block",
              lineClamp: 1,
              marginTop: 14,
              fontFamily: MONO,
              fontWeight: 500,
              fontSize: 22,
              color: PAINT,
            }}
          >
            {venue}
          </div>
        ) : null}
      </div>
      {pic ? (
        <div
          style={{
            position: "absolute",
            right: PAD,
            top: 62,
            width: FRAME_W,
            height: FRAME_H,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#FFFFFF",
            border: `2px solid ${LINE}`,
            borderRadius: 14,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pic.src} width={pic.width} height={pic.height} alt="" />
        </div>
      ) : null}
      <div style={{ position: "absolute", left: PAD, bottom: 48, display: "flex" }}>
        <Brand />
      </div>
      <div style={{ position: "absolute", right: PAD, bottom: 64, display: "flex" }}>
        <Address path={s.path} />
      </div>
      <div style={{ position: "absolute", left: 0, bottom: 0, width: 1200, height: 10, display: "flex", background: SURFACE }} />
    </Frame>,
    false,
  );
}

/* ==================================================================================================
 * News article
 * ================================================================================================ */

export type NewsCardInput = {
  headline: string;
  dateLabel: string;
  image?: string;
  path: string;
};

export async function renderNewsCard(n: NewsCardInput) {
  const IMG_W = 440;
  const pic = await loadPic(n.image, IMG_W, 630, { fit: "cover", position: "attention", quality: 80 });
  const textW = pic ? 1200 - IMG_W - 8 - PAD - 56 : 1200 - 2 * PAD;
  const fit = fitTitle(n.headline, { boxW: textW, boxH: 330, maxLines: 5, max: 92, min: 44, lh: 1.0, tracking: -0.005 });
  return finish(
    <Frame>
      <div style={{ position: "absolute", left: PAD, top: 62, width: textW, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <Pill color={ON_PAINT} border={PAINT} bg={PAINT}>
            News
          </Pill>
          <div style={{ display: "flex", marginLeft: 20, fontFamily: MONO, fontWeight: 500, fontSize: 24, color: INK_2 }}>
            {n.dateLabel}
          </div>
        </div>
        <div
          style={{
            display: "block",
            lineClamp: 5,
            marginTop: 28,
            fontFamily: DISPLAY,
            fontWeight: 700,
            fontSize: fit.size,
            lineHeight: 1.0,
            letterSpacing: "-0.005em",
            color: INK,
          }}
        >
          {n.headline}
        </div>
      </div>
      {pic ? (
        <div style={{ position: "absolute", right: 0, top: 0, width: IMG_W + 8, height: 630, display: "flex" }}>
          <div style={{ display: "flex", width: 8, height: 630, background: PAINT }} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pic.src} width={IMG_W} height={630} alt="" />
        </div>
      ) : null}
      <div style={{ position: "absolute", left: PAD, bottom: 48, display: "flex" }}>
        <Brand />
      </div>
      {pic ? null : (
        <div style={{ position: "absolute", right: PAD, bottom: 64, display: "flex" }}>
          <Address path={n.path} />
        </div>
      )}
    </Frame>,
    true,
  );
}

/* ==================================================================================================
 * Team member
 * ================================================================================================ */

export type PersonCardInput = {
  name: string;
  role: string;
  image?: string;
  path: string;
};

// Coordinates are normalized to the source portrait, with a little headroom above the face.
const portraitFocus: Partial<Record<string, FocalPoint>> = teamSocialCrops;

export async function renderPersonCard(p: PersonCardInput) {
  const D = 400;
  const pic = await loadPic(p.image, D, D, {
    squareFocus: p.image ? portraitFocus[p.image] : undefined,
    quality: 84,
  });
  const textW = 1200 - 2 * PAD - D - 72;
  const nameFit = fitTitle(p.name, { boxW: textW, boxH: 260, maxLines: 3, max: 132, min: 56, lh: 0.95, tracking: -0.005 });
  const roleSize = fitSans(p.role, { boxW: textW, maxLines: 3, max: 32, min: 22 });
  return finish(
    <Frame>
      {/* Lane paint ring: a dashed yellow circle behind the portrait */}
      <div
        style={{
          position: "absolute",
          right: PAD - 14,
          top: 115 - 14,
          width: D + 28,
          height: D + 28,
          display: "flex",
          borderRadius: (D + 28) / 2,
          border: `6px dashed ${PAINT}`,
        }}
      />
      <div
        style={{
          position: "absolute",
          right: PAD,
          top: 115,
          width: D,
          height: D,
          display: "flex",
          borderRadius: D / 2,
          overflow: "hidden",
          background: SURFACE,
        }}
      >
        {pic ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pic.src} width={D} height={D} alt="" />
        ) : (
          <div
            style={{
              display: "flex",
              width: D,
              height: D,
              alignItems: "center",
              justifyContent: "center",
              fontFamily: DISPLAY,
              fontWeight: 700,
              fontSize: 190,
              color: PAINT,
            }}
          >
            {p.name
              .split(/\s+/)
              .filter((w) => /^[A-Za-z]/.test(w))
              .map((w) => w[0])
              .slice(0, 2)
              .join("")
              .toUpperCase()}
          </div>
        )}
      </div>
      <div style={{ position: "absolute", left: PAD, top: 62, width: textW, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex" }}>
          <Pill color={ON_PAINT} border={PAINT} bg={PAINT}>
            Team
          </Pill>
        </div>
        <div
          style={{
            display: "block",
            lineClamp: 3,
            marginTop: 30,
            fontFamily: DISPLAY,
            fontWeight: 700,
            fontSize: nameFit.size,
            lineHeight: 0.95,
            letterSpacing: "-0.005em",
            color: INK,
          }}
        >
          {p.name}
        </div>
        <div
          style={{
            display: "block",
            lineClamp: 3,
            marginTop: 26,
            fontFamily: SANS,
            fontWeight: 600,
            fontSize: roleSize,
            lineHeight: 1.25,
            color: INK_2,
          }}
        >
          {p.role}
        </div>
      </div>
      <div style={{ position: "absolute", left: PAD, bottom: 48, display: "flex" }}>
        <Brand />
      </div>
      <div style={{ position: "absolute", left: 0, bottom: 0, width: 1200, height: 10, display: "flex", background: SURFACE }} />
    </Frame>,
    false,
  );
}

/* Kept for pages that still call the old generic card. */
export async function renderDefaultOgCard() {
  return renderHomeCard();
}
