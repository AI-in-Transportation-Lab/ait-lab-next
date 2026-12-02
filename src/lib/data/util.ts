// Internal helpers shared by the loaders. Not part of the public API.
import fs from "node:fs";
import path from "node:path";
import { getImageSize, type ImageSize } from "./images";

export function slugify(input: string, maxWords = 0): string {
  let s = input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['‘’“”]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (maxWords > 0) s = s.split("-").slice(0, maxWords).join("-");
  return s;
}

/** Make slugs unique in order of appearance: foo, foo-2, foo-3. */
export function uniqueSlugs(base: string[]): string[] {
  const seen = new Map<string, number>();
  return base.map((b) => {
    const n = (seen.get(b) ?? 0) + 1;
    seen.set(b, n);
    return n === 1 ? b : `${b}-${n}`;
  });
}

export const clean = (s: unknown): string => (typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "");
export const orUndef = (s: unknown): string | undefined => clean(s) || undefined;

export const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];
export const MONTH_LABELS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function monthNumber(name: unknown): number | null {
  if (typeof name !== "string") return null;
  const i = MONTHS.indexOf(name.trim().toLowerCase());
  return i === -1 ? null : i + 1;
}

/** "May 27, 2026" -> "2026-05-27". Returns "" when it cannot be parsed. */
export function parseLongDate(s: string): string {
  const m = /^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/.exec(s.trim());
  if (!m) return "";
  const month = monthNumber(m[1]);
  if (!month) return "";
  return `${m[3]}-${String(month).padStart(2, "0")}-${String(Number(m[2])).padStart(2, "0")}`;
}

export const contentPath = (...parts: string[]) => path.join(process.cwd(), "src", "content", ...parts);

export function readDir(dir: string, ext: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith(ext)).sort();
}

export type Img = { src: string } & Partial<ImageSize>;

/** Attach reserved dimensions from the image manifest. */
export function img(src: string | undefined | null): Img | undefined {
  if (!src) return undefined;
  const size = getImageSize(src);
  return size ? { src, ...size } : { src };
}
