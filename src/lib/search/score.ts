import type { SearchType, WireItem } from "./types";

/** An index entry with its normalized search strings precomputed once. */
export type Entry = {
  type: SearchType;
  title: string;
  sub: string;
  href: string;
  external: boolean;
  kw: string;
  number?: string;
  initials?: string;
  ongoing: boolean;
  /** normalized title, sub, keywords, and project number digits */
  nt: string;
  ns: string;
  nk: string;
  nd: string;
  /** position in the index, the final tiebreak */
  i: number;
};

export type Scored = { e: Entry; score: number };

const MARKS = /[̀-ͯ]/g;

/** Lowercase, strip diacritics. */
export function norm(s: string): string {
  return s.normalize("NFD").replace(MARKS, "").toLowerCase();
}

export function prepare(items: WireItem[]): Entry[] {
  return items.map((w, i) => ({
    type: w.t,
    title: w.n,
    sub: w.s ?? "",
    href: w.h,
    external: w.x === 1,
    kw: w.k ?? "",
    number: w.p,
    initials: w.b,
    ongoing: w.o === 1,
    nt: norm(w.n),
    ns: norm(w.s ?? ""),
    nk: norm(w.k ?? ""),
    nd: w.p ? w.p.replace(/\D/g, "") : "",
    i,
  }));
}

/** Result ordering nudge by type. Pages and projects sit slightly above publications. */
export const TYPE_BOOST: Record<SearchType, number> = {
  page: 1.2,
  project: 1.1,
  area: 1.05,
  person: 1.05,
  tool: 1.0,
  story: 1.0,
  thesis: 1.0,
  course: 1.0,
  news: 0.95,
  trb: 0.95,
  alumni: 0.95,
  pub: 0.9,
};

const isBoundary = (c: string) => !/[a-z0-9]/.test(c);

/** 3 = prefix of the field, 2 = start of a later word, 1 = substring, 0 = none. */
function where(hay: string, tok: string, allowSubstring: boolean): number {
  const at = hay.indexOf(tok);
  if (at < 0) return 0;
  if (at === 0) return 3;
  let from = at;
  while (from >= 0) {
    if (isBoundary(hay[from - 1]!)) return 2;
    from = hay.indexOf(tok, from + 1);
  }
  return allowSubstring ? 1 : 0;
}

export function tokenize(q: string): string[] {
  return norm(q)
    .split(/[\s,]+/)
    .filter(Boolean);
}

/** Score one entry. Every token has to match somewhere, otherwise 0. */
export function scoreEntry(e: Entry, toks: string[], phrase: string): number {
  let total = 0;
  for (const tok of toks) {
    const sub = tok.length >= 3; // 1 and 2 letter tokens match word starts only
    let best = 0;
    const wt = where(e.nt, tok, sub);
    if (wt) best = wt === 3 ? 1000 : wt === 2 ? 700 : 400;
    if (e.nd && /^[\d-]+$/.test(tok)) {
      const d = tok.replace(/\D/g, "");
      if (d && e.nd.includes(d)) best = Math.max(best, e.nd.startsWith(d) || e.nd.endsWith(d) ? 950 : 600);
    }
    if (best < 300) {
      const ws = where(e.ns, tok, sub);
      if (ws) best = Math.max(best, ws >= 2 ? 220 : 130);
      const wk = where(e.nk, tok, sub);
      if (wk) {
        // A whole word in the keywords (an acronym such as "kan") counts almost like a title word.
        const whole = wk >= 2 && new RegExp(`(^|[^a-z0-9])${tok.replace(/[^a-z0-9]/g, "\\$&")}($|[^a-z0-9])`).test(e.nk);
        best = Math.max(best, whole && tok.length >= 3 ? 500 : wk >= 2 ? 160 : 90);
      }
    }
    if (!best) return 0;
    total += best;
  }
  if (toks.length > 1) {
    if (e.nt.startsWith(phrase)) total += 600;
    else if (e.nt.includes(phrase)) total += 250;
  }
  // Shorter titles win ties: an exact-ish title beats a long one that merely contains the word.
  total -= Math.min(e.nt.length, 200) * 0.2;
  return total * TYPE_BOOST[e.type];
}

export function search(entries: Entry[], query: string): Scored[] {
  const toks = tokenize(query);
  if (!toks.length) return [];
  const phrase = toks.join(" ");
  const out: Scored[] = [];
  for (const e of entries) {
    const s = scoreEntry(e, toks, phrase);
    if (s > 0) out.push({ e, score: s });
  }
  out.sort((a, b) => b.score - a.score || a.e.i - b.e.i);
  return out;
}

/**
 * Ranges of `text` that match any token, for highlighting. Works on the original string by
 * normalizing one character at a time, so diacritics and case do not shift the offsets.
 */
export function matchRanges(text: string, toks: string[]): [number, number][] {
  if (!toks.length || !text) return [];
  let n = "";
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = norm(text[i]!);
    for (let j = 0; j < c.length; j++) {
      n += c[j];
      map.push(i);
    }
  }
  const raw: [number, number][] = [];
  for (const tok of toks) {
    const sub = tok.length >= 3;
    let at = n.indexOf(tok);
    while (at >= 0) {
      if (sub || at === 0 || isBoundary(n[at - 1]!)) {
        raw.push([map[at]!, map[at + tok.length - 1]! + 1]);
      }
      at = n.indexOf(tok, at + tok.length);
    }
  }
  raw.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const r of raw) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  return merged;
}
