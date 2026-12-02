import type { Book } from "@/lib/data/books";

/**
 * Physical size of each book in inches, so the shelf has the slight height and thickness differences of
 * real books. Everything on the page is drawn in `--u` (pixels per inch), set by the parent per breakpoint.
 * Heights and cover widths of the two books in print follow their trim sizes and scans; the 2027 books use
 * one series trim. Spine thickness is drawn about twice the real one so the spine type stays legible.
 */
export interface BookGeometry {
  /** Height. */
  h: number;
  /** Cover width (the depth of the box when the spine faces you). */
  d: number;
  /** Spine thickness. */
  t: number;
}

const SERIES = { h: 9.25, d: 6.17 };
/** Small, fixed variation so the four series spines do not look stamped. */
const SERIES_THICKNESS = [1.34, 1.46, 1.3, 1.42];

export function bookGeometry(book: Book, seriesIndex = 0): BookGeometry {
  if (book.status === "published" && book.coverSize) {
    // 7 x 10 in handbook vs 6 x 9 in monograph: height from the trim, width from the scan's aspect.
    const h = book.editors ? 10 : 9.21;
    const d = +(h * (book.coverSize.width / book.coverSize.height)).toFixed(2);
    return { h, d, t: book.editors ? 1.58 : 1.26 };
  }
  return { ...SERIES, t: SERIES_THICKNESS[seriesIndex % SERIES_THICKNESS.length] };
}

/** Surnames for the spine: "Das", "Das and Rafe", "Huang, Ye, Stewart and Das". */
export function spineAuthors(book: Book): string {
  const last = book.authors.map((n) => n.split(" ").at(-1) ?? n);
  return last.length < 2 ? (last[0] ?? "") : `${last.slice(0, -1).join(", ")} and ${last.at(-1)}`;
}

/** Split a title into two lines at the space nearest the middle. */
function splitTitle(title: string): [string, string] {
  const mid = title.length / 2;
  let best = -1;
  for (let i = 0; i < title.length; i++) {
    if (title[i] === " " && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  }
  return best < 0 ? [title, ""] : [title.slice(0, best), title.slice(best + 1)];
}

/** Average advance of Barlow Condensed 700 in mixed case, in em, with a little margin. */
const BARLOW_EM = 0.45;
/** Average advance of Overpass 600, in em. */
const OVERPASS_EM = 0.56;
export const SPINE_AUTHOR_SIZE = 0.24;

export interface SpineTitle {
  lines: string[];
  /** Font size in inches (multiply by --u). */
  size: number;
}

/**
 * Fits the title on the spine in one or two lines, whichever allows the larger type. The length available
 * is the spine height less the year cap, the author line and the publisher at the foot.
 */
export function fitSpineTitle(book: Book, g: BookGeometry): SpineTitle {
  const authorLen = spineAuthors(book).length * OVERPASS_EM * SPINE_AUTHOR_SIZE;
  const avail = g.h - 1.05 - 0.95 - authorLen - 0.55;
  const one = Math.min(0.62 * g.t, avail / (book.title.length * BARLOW_EM));
  const lines = splitTitle(book.title);
  const longest = Math.max(lines[0].length, lines[1].length);
  const two = lines[1] ? Math.min(0.4 * g.t, avail / (longest * BARLOW_EM)) : 0;
  return two > one * 1.15 ? { lines, size: +two.toFixed(3) } : { lines: [book.title], size: +one.toFixed(3) };
}

/** `calc(var(--u) * n)` */
export const u = (n: number) => `calc(var(--u) * ${+n.toFixed(3)})`;
