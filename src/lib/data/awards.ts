/** An award line from team.json split into parts the profile page can lay out. */
export interface AwardParts {
  /** Award name, with any placing ("second overall", "finalist") kept. */
  title: string;
  /** "$5,000", when the line names an amount. */
  amount?: string;
  /** "2026", "2025, 2026", "Fall 2026 - Spring 2027", when the line names a year or term. */
  when?: string;
  /** The sentences after the award name: who gave it, what it was for. */
  note?: string;
}

const AMOUNT = /\$[\d,]+(?:\.\d+)?/;
// A parenthetical that holds a year or a term: (2026), (2025, 2026), (Fall 2026 - Spring 2027).
const WHEN_PAREN = /\s*\(([^()]*\b(?:19|20)\d{2}\b[^()]*)\)/;
// "— Fall 2026 & Spring 2027:" written after a dash.
const WHEN_DASH = /\s*[—–-]\s*((?:Fall|Spring|Summer)\s+(?:19|20)\d{2}(?:\s*(?:&|and|-|to)\s*(?:Fall|Spring|Summer)\s+(?:19|20)\d{2})?)\s*:?/;
// End of the award name: a period after a lowercase letter, digit or closing bracket, so "S.T.A.R. Grant"
// and "Jo Anne J. Trow" stay whole.
const SENTENCE_END = /(?<=[a-z0-9)”"])\.\s+(?=[A-Z“"])/;

export function parseAward(line: string): AwardParts {
  let text = line.trim();
  let amount: string | undefined;
  let when: string | undefined;

  const a = AMOUNT.exec(text);
  if (a) {
    amount = a[0];
    text = text.replace(new RegExp(`\\s*[,:]?\\s*\\${a[0].replace(/[.]/g, "\\.")}`), "");
  }
  const w = WHEN_PAREN.exec(text) ?? WHEN_DASH.exec(text);
  if (w) {
    when = w[1].trim().replace(/\s*-\s*/g, " to ");
    text = text.replace(w[0], "");
  }

  const [head, ...rest] = text.split(SENTENCE_END);
  const title = head
    .replace(/\s+,/g, ",")
    .replace(/,\s*,/g, ",")
    .replace(/[\s,.:]+$/, "")
    .trim();
  const note = rest.join(". ").trim() || undefined;
  const ended = note && /[.!?”"]$/.test(note) ? note : note ? `${note}.` : undefined;
  return { title, amount, when, ...(ended ? { note: ended } : {}) };
}

/** Latest year an award line mentions in its date, or 0 when it has none. */
function latestYear(a: AwardParts): number {
  const years = (a.when ?? "").match(/\b(?:19|20)\d{2}\b/g);
  return years ? Math.max(...years.map(Number)) : 0;
}

/** Parsed awards, newest first. Awards without a year keep their order at the end. */
export function sortedAwards(lines: string[]): AwardParts[] {
  return lines
    .map(parseAward)
    .map((a, i) => ({ a, i, y: latestYear(a) }))
    .sort((x, y) => (y.y || -1) - (x.y || -1) || x.i - y.i)
    .map((x) => x.a);
}
