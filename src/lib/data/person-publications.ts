import type { Person } from "./team";
import type { Publication } from "./publications";

export type AuthorRole = "first" | "co";

/**
 * Other spellings of a member's name in the publication records, by person slug. Names that only differ by
 * dots, middle initials or a Ph.D. suffix already match without an entry here.
 */
const ALIASES: Record<string, string[]> = {
  "syed-aaqib-javed": ["Syed Javed", "Sayed Aaqib Javed"],
};

/** "Md. Monzurul Islam, Ph.D." and "Md Monzurul Islam" both become "md monzurul islam". Initials are dropped. */
export function authorKey(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/,?\s*(Ph\.?\s?D|P\.?\s?E)\.?\s*$/gi, "")
    .toLowerCase()
    .replace(/[^a-z\s-]/g, " ")
    .replace(/-/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1)
    .join(" ");
}

/** The person's papers in the lab's publication list, newest first, each marked first author or co-author. */
export function publicationsFor(person: Person, items: Publication[]): (Publication & { role: AuthorRole })[] {
  const keys = new Set([person.name, ...(ALIASES[person.slug] ?? [])].map(authorKey));
  const out: (Publication & { role: AuthorRole })[] = [];
  for (const pub of items) {
    const authors = pub.authors
      .split(",")
      .map((a) => a.trim())
      .filter((a) => a && !/^et al\.?$/i.test(a));
    const at = authors.findIndex((a) => keys.has(authorKey(a)));
    if (at >= 0) out.push({ ...pub, role: at === 0 ? "first" : "co" });
  }
  return out.sort((a, b) => b.year - a.year || (b.month ?? 0) - (a.month ?? 0) || (b.day ?? 0) - (a.day ?? 0));
}
