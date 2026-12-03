import type { Story, StoryAuthor } from "@/lib/data/stories";

/** DOI from the BibTeX field, or from a doi.org button URL. */
export function storyDoi(story: Story): string | undefined {
  if (story.doi) return story.doi;
  const fromBib = /doi\s*=\s*[{"]([^}"]+)[}"]/i.exec(story.bibtex ?? "")?.[1]?.trim();
  if (fromBib) return fromBib;
  for (const b of story.buttons) {
    const m = /doi\.org\/(10\.[^\s]+)$/i.exec(b.url);
    if (m) return decodeURIComponent(m[1]);
  }
  return undefined;
}

/** "Subasish Das, Ph.D." becomes "Subasish Das", so a comma-separated author line reads cleanly. */
export function cleanName(name: string): string {
  return name.replace(/,?\s*(Ph\.?D\.?|M\.?Sc?\.?|Dr\.)\s*$/i, "").trim();
}

/** "Md Monzurul Islam" becomes "Islam, M. M." */
function apaName(name: string): string {
  const parts = cleanName(name).split(/\s+/);
  const last = parts.pop() ?? "";
  const initials = parts.map((p) => `${p[0].toUpperCase()}.`).join(" ");
  return initials ? `${last}, ${initials}` : last;
}

/** An APA style reference built from the front matter. */
export function apaCitation(story: Story): string {
  const names = story.authors.map((a) => apaName(a.name));
  let who = names[0] ?? "";
  if (names.length === 2) who = `${names[0]}, & ${names[1]}`;
  if (names.length > 2) who = `${names.slice(0, -1).join(", ")}, & ${names[names.length - 1]}`;
  const doi = storyDoi(story);
  const title = story.title.replace(/[.?!]$/, "");
  return [`${who} (${story.year}).`, `${title}.`, story.category ? `${story.category}.` : "", doi ? `https://doi.org/${doi}` : ""]
    .filter(Boolean)
    .join(" ");
}

/** First sentences of the abstract, up to about 200 characters, for the meta description. */
export function abstractDescription(abstract: string, max = 200): string {
  const text = abstract.replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const sentences = text.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [];
  let out = "";
  for (const s of sentences) {
    if ((out + s).trim().length > max) break;
    out += s;
  }
  if (out.trim()) return out.trim();
  const cut = text.slice(0, max - 3);
  return `${cut.slice(0, cut.lastIndexOf(" "))}...`;
}

export type AuthorWithMark = StoryAuthor & { mark?: number };

/** Number the distinct affiliations when there is more than one. */
export function authorsWithAffiliations(story: Story): { authors: AuthorWithMark[]; affiliations: string[] } {
  const affs: string[] = [];
  for (const a of story.authors) {
    if (a.affiliation && !affs.includes(a.affiliation)) affs.push(a.affiliation);
  }
  if (!affs.length) affs.push(...story.affiliations);
  const authors = story.authors.map((a) => ({
    ...a,
    mark: affs.length > 1 && a.affiliation ? affs.indexOf(a.affiliation) + 1 : undefined,
  }));
  return { authors, affiliations: affs };
}

/** Anchor id for a heading: lowercase words joined by hyphens. Emoji and punctuation drop out. */
export function headingId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

export type TocItem = { id: string; label: string };

/** The level 2 headings of the story body, in order, with markdown marks and emoji removed. */
export function storyToc(source: string): TocItem[] {
  const items: TocItem[] = [];
  const seen = new Set<string>();
  let fenced = false;
  for (const line of source.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) continue;
    const m = /^##\s+(.+?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const plain = m[1]
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[*_`]/g, "")
      .trim();
    const id = headingId(plain);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const label = plain.replace(/[\p{Extended_Pictographic}️‍]/gu, "").trim();
    items.push({ id, label: label || plain });
  }
  return items;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-11-21" becomes "Nov 2026"; a bare year stays as it is. */
export function formatStoryDate(iso: string): string {
  const [y, m] = iso.split("-");
  const month = m ? MONTHS[Number(m) - 1] : undefined;
  return month ? `${month} ${y}` : y;
}
