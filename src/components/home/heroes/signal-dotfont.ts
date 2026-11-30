/**
 * A 5 x 7 dot font with descenders, for the message board. Each glyph is nine rows of five dots: rows 0 to 6
 * hold capitals and ascenders, lowercase sits on rows 2 to 6, and rows 7 and 8 take descenders. Drawn by
 * hand after the classic character-LCD and changeable-message-sign fonts, so every stroke lands on a dot.
 */
const G: Record<string, string> = {
  A: ".###. #...# #...# ##### #...# #...# #...#",
  B: "####. #...# #...# ####. #...# #...# ####.",
  C: ".###. #...# #.... #.... #.... #...# .###.",
  D: "###.. #..#. #...# #...# #...# #..#. ###..",
  E: "##### #.... #.... ####. #.... #.... #####",
  F: "##### #.... #.... ####. #.... #.... #....",
  G: ".###. #...# #.... #.### #...# #...# .####",
  H: "#...# #...# #...# ##### #...# #...# #...#",
  I: ".###. ..#.. ..#.. ..#.. ..#.. ..#.. .###.",
  J: "..### ...#. ...#. ...#. ...#. #..#. .##..",
  K: "#...# #..#. #.#.. ##... #.#.. #..#. #...#",
  L: "#.... #.... #.... #.... #.... #.... #####",
  M: "#...# ##.## #.#.# #.#.# #...# #...# #...#",
  N: "#...# #...# ##..# #.#.# #..## #...# #...#",
  O: ".###. #...# #...# #...# #...# #...# .###.",
  P: "####. #...# #...# ####. #.... #.... #....",
  Q: ".###. #...# #...# #...# #.#.# #..#. .##.#",
  R: "####. #...# #...# ####. #.#.. #..#. #...#",
  S: ".#### #.... #.... .###. ....# ....# ####.",
  T: "##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..",
  U: "#...# #...# #...# #...# #...# #...# .###.",
  V: "#...# #...# #...# #...# #...# .#.#. ..#..",
  W: "#...# #...# #...# #.#.# #.#.# #.#.# .#.#.",
  X: "#...# #...# .#.#. ..#.. .#.#. #...# #...#",
  Y: "#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..",
  Z: "##### ....# ...#. ..#.. .#... #.... #####",
  a: "..... ..... .###. ....# .#### #...# .####",
  b: "#.... #.... #.##. ##..# #...# #...# ####.",
  c: "..... ..... .###. #.... #.... #...# .###.",
  d: "....# ....# .##.# #..## #...# #...# .####",
  e: "..... ..... .###. #...# ##### #.... .###.",
  f: "..##. .#..# .#... ###.. .#... .#... .#...",
  g: "..... ..... .#### #...# #...# #...# .#### ....# .###.",
  h: "#.... #.... #.##. ##..# #...# #...# #...#",
  i: "..#.. ..... .##.. ..#.. ..#.. ..#.. .###.",
  j: "...#. ..... ..##. ...#. ...#. ...#. ...#. #..#. .##..",
  k: "#.... #.... #..#. #.#.. ##... #.#.. #..#.",
  l: ".##.. ..#.. ..#.. ..#.. ..#.. ..#.. .###.",
  m: "..... ..... ##.#. #.#.# #.#.# #.#.# #.#.#",
  n: "..... ..... #.##. ##..# #...# #...# #...#",
  o: "..... ..... .###. #...# #...# #...# .###.",
  p: "..... ..... ####. #...# #...# #...# ####. #.... #....",
  q: "..... ..... .#### #...# #...# #...# .#### ....# ....#",
  r: "..... ..... #.##. ##..# #.... #.... #....",
  s: "..... ..... .###. #.... .###. ....# ####.",
  t: ".#... .#... ###.. .#... .#... .#..# ..##.",
  u: "..... ..... #...# #...# #...# #..## .##.#",
  v: "..... ..... #...# #...# #...# .#.#. ..#..",
  w: "..... ..... #...# #...# #.#.# #.#.# .#.#.",
  x: "..... ..... #...# .#.#. ..#.. .#.#. #...#",
  y: "..... ..... #...# #...# #...# #...# .#### ....# .###.",
  z: "..... ..... ##### ...#. ..#.. .#... #####",
  "0": ".###. #...# #..## #.#.# ##..# #...# .###.",
  "1": "..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.",
  "2": ".###. #...# ....# ...#. ..#.. .#... #####",
  "3": "####. ....# ....# .###. ....# ....# ####.",
  "4": "...#. ..##. .#.#. #..#. ##### ...#. ...#.",
  "5": "##### #.... ####. ....# ....# #...# .###.",
  "6": ".###. #.... #.... ####. #...# #...# .###.",
  "7": "##### ....# ...#. ..#.. .#... .#... .#...",
  "8": ".###. #...# #...# .###. #...# #...# .###.",
  "9": ".###. #...# #...# .#### ....# ....# .###.",
  "-": "..... ..... ..... ##### ..... ..... .....",
  ",": "..... ..... ..... ..... ..... .##.. ..#.. .#...",
  ".": "..... ..... ..... ..... ..... .##.. .##..",
};

/** Glyph rows as bit masks (bit 4 is the leftmost dot), parsed once. */
const GLYPHS = new Map<string, number[]>(
  Object.entries(G).map(([ch, s]) => [
    ch,
    s
      .split(" ")
      .map((r) => parseInt(r.replace(/#/g, "1").replace(/\./g, "0"), 2)),
  ]),
);

export const DOT_GLYPH_W = 5;
export const DOT_ADVANCE = 6; // glyph plus a one-dot gap
export const DOT_SPACE = 4; // a word space, in dots
export const DOT_LINE = 11; // nine rows plus a two-dot lead
export const DOT_ROWS = 9;

/** Width of a run of text in dots, without the trailing gap. */
export function dotWidth(text: string): number {
  let w = 0;
  for (const ch of text) w += ch === " " ? DOT_SPACE : DOT_ADVANCE;
  return Math.max(0, w - 1);
}

/** Greedy word wrap into lines no wider than `cols` dots. */
export function dotWrap(text: string, cols: number): string[] {
  const lines: string[] = [];
  let cur = "";
  for (const word of text.split(" ")) {
    const next = cur ? `${cur} ${word}` : word;
    if (dotWidth(next) > cols && cur) {
      lines.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Height in dots of `n` lines. */
export const dotBlock = (n: number) =>
  n > 0 ? (n - 1) * DOT_LINE + DOT_ROWS : 0;

/**
 * Set `text` centred into a `cols` x `rows` grid (1 = lit). Lines wrap at words; the block is centred both
 * ways on the cap line, so a line without descenders does not sit high.
 */
export function dotSet(
  text: string,
  cols: number,
  rows: number,
  grid: Uint8Array,
) {
  grid.fill(0);
  const lines = dotWrap(text, cols - 2);
  // Centre on the capital height: the last line's descender rows hang below the centre box.
  const block = (lines.length - 1) * DOT_LINE + 7;
  const top = Math.max(0, Math.floor((rows - block) / 2));
  lines.forEach((line, k) => {
    let x = Math.floor((cols - dotWidth(line)) / 2);
    const y0 = top + k * DOT_LINE;
    for (const ch of line) {
      if (ch === " ") {
        x += DOT_SPACE;
        continue;
      }
      const g = GLYPHS.get(ch) ?? GLYPHS.get(ch.toUpperCase());
      if (g) {
        for (let r = 0; r < g.length; r++) {
          const y = y0 + r;
          if (y < 0 || y >= rows) continue;
          for (let c = 0; c < DOT_GLYPH_W; c++) {
            const gx = x + c;
            if (gx >= 0 && gx < cols && (g[r]! >> (DOT_GLYPH_W - 1 - c)) & 1)
              grid[y * cols + gx] = 1;
          }
        }
      }
      x += DOT_ADVANCE;
    }
  });
}
