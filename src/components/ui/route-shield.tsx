import { cn } from "@/lib/cn";

type Size = "sm" | "md" | "lg";

type RouteShieldProps = {
  /** Project number such as "0-7301". Omit for the blank shield. */
  number?: string | null;
  /** Shown on the blank shield when there is no number, for example "TD" for TxDOT. Up to 4 characters. */
  initials?: string;
  size?: Size;
  /** Yellow body with a dark number and a dark band. Use at most once per view. */
  paint?: boolean;
  /** Short sponsor label on the top band, for example "TXDOT" or "NCHRP". Shown uppercase. Plain band when absent. */
  band?: string;
  /** "authentic" is the real blue and red Interstate colors. For one project hero per page. */
  tone?: "site" | "authentic";
  /** Accessible name. Default "Project 0-7301" or "Project, no number". */
  label?: string;
  className?: string;
};

/** Height in px. Width follows the variant proportion (standard 1:1, wide 1.25:1). */
const HEIGHT: Record<Size, number> = { sm: 32, md: 48, lg: 96 };

/* Interstate shield geometry (public domain MUTCD design). Two fixed shapes, never stretched. */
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

const GLYPH = 0.47; // average advance of Barlow Condensed 700 digits and caps, in em
const CAP = 0.7; // cap height in em

/** Split a long number onto two lines at the separator nearest the middle. */
function splitLines(text: string): string[] {
  if (text.length <= 8) return [text];
  const mid = text.length / 2;
  let best = -1;
  for (let i = 1; i < text.length - 1; i++) {
    if ("-/. ".includes(text[i]!) && (best < 0 || Math.abs(i + 0.5 - mid) < Math.abs(best + 0.5 - mid))) best = i;
  }
  if (best < 0) best = Math.floor(mid) - 1;
  const first = text.slice(0, best + 1).trimEnd();
  const second = text.slice(best + 1).trimStart();
  return [first, second];
}

/**
 * The route shield: a real Interstate shield with a rim, a top band and a body, for a project number.
 * Two fixed proportions only (standard 1:1 for up to 3 characters, wide 1.25:1 for more), scaled uniformly,
 * so the shape never stretches. Long numbers break onto two lines at a separator. Number in Barlow Condensed.
 * Without a number it shows sponsor initials on a muted body with a dashed rim.
 * One of the three road elements. Only for project numbers.
 */
export function RouteShield({
  number,
  initials,
  size = "md",
  paint,
  band,
  tone = "site",
  label,
  className,
}: RouteShieldProps) {
  const blank = !number;
  const text = (blank ? (initials ?? "").slice(0, 4) : number!).trim().toUpperCase();
  const g = text.length >= 4 ? WIDE : STANDARD;
  const lines = splitLines(text);
  const two = lines.length === 2;

  const longest = Math.max(...lines.map((l) => l.length), 1);
  const maxFont = two ? g.h * 0.25 : g.h * 0.49;
  const fs = Math.min(maxFont, g.bodyW / (longest * GLYPH));
  const gap = fs * 0.98;
  const baselines = two
    ? [g.bodyY - gap / 2 + (CAP * fs) / 2, g.bodyY + gap / 2 + (CAP * fs) / 2]
    : [g.bodyY + (CAP * fs) / 2];

  const authentic = tone === "authentic" && !blank;
  const painted = paint && !blank && !authentic;
  const bodyFill = blank ? "#2a2d32" : authentic ? "#003f87" : painted ? "var(--paint)" : "#15171a";
  const bodyInk = blank ? "#b3b6bb" : painted ? "#101113" : "#ffffff";
  const bandFill = blank ? "#6b7078" : authentic ? "#af1e2d" : painted ? "#15171a" : "var(--paint)";
  const bandInk = authentic ? "#ffffff" : painted ? "var(--paint)" : "#101113";

  const bandText = (band ?? "").trim().toUpperCase().slice(0, 12);
  const bandFs = Math.min(g.h * 0.145, g.bandW / (Math.max(bandText.length, 1) * 0.5));

  const height = HEIGHT[size];
  const width = Math.round((height * g.w) / g.h);
  const name = label ?? (blank ? "Project, no number" : `Project ${number}`);
  const font = "var(--font-display), 'Arial Narrow', sans-serif";

  return (
    <svg
      role="img"
      aria-label={name}
      viewBox={`0 0 ${g.w} ${g.h}`}
      width={width}
      height={height}
      className={cn("inline-block shrink-0", className)}
    >
      <path
        d={g.outline}
        fill="#ffffff"
        fillOpacity={blank ? 0.6 : 1}
        stroke="#101113"
        strokeWidth={1}
        strokeDasharray={blank ? "4 3" : undefined}
        vectorEffect="non-scaling-stroke"
      />
      <path d={g.body} fill={bodyFill} />
      <path d={g.band} fill={bandFill} />
      {bandText && !blank ? (
        <text
          x={g.w / 2}
          y={g.bandY + (CAP * bandFs) / 2}
          textAnchor="middle"
          fontFamily={font}
          fontWeight={700}
          fontSize={bandFs}
          letterSpacing={bandFs * 0.04}
          fill={bandInk}
        >
          {bandText}
        </text>
      ) : null}
      {lines.map((l, i) => (
        <text
          key={i}
          x={g.w / 2}
          y={baselines[i]}
          textAnchor="middle"
          fontFamily={font}
          fontWeight={700}
          fontSize={fs}
          fill={bodyInk}
          style={{ fontVariantNumeric: "lining-nums" }}
        >
          {l}
        </text>
      ))}
    </svg>
  );
}
