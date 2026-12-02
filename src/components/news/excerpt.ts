/** First plain paragraph of a Markdown body, with inline Markdown removed. */
export function excerptOf(markdown: string | undefined, max = 240): string {
  if (!markdown) return "";
  const blocks = markdown.split(/\n{2,}/).map((b) => b.trim());
  const para = blocks.find((b) => b && !/^(#|!\[|<!--|\*\s|-\s|>|\d+\.\s)/.test(b));
  if (!para) return "";
  const text = para
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 120 ? lastSpace : max).replace(/[,;:.\s]+$/, "")}...`;
}

/** First Markdown image in a body: { alt, src }. */
export function firstImageOf(markdown: string | undefined): { alt: string; src: string } | undefined {
  const m = markdown ? /!\[([^\]]*)\]\(([^)\s]+)\)/.exec(markdown) : null;
  return m ? { alt: m[1], src: m[2] } : undefined;
}

const GENERIC_ALT = /^(image|photo|picture)(\s+description)?$/i;

/** Alt text from Markdown, or a descriptive fallback when it is empty or a placeholder. */
export function altOrFallback(alt: string | undefined, fallback: string): string {
  const a = (alt ?? "").trim();
  return !a || GENERIC_ALT.test(a) ? fallback : a;
}
