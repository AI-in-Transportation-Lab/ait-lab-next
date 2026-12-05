import raw from "@/data/lab_tools.json";
import { getProjects } from "./projects";
import { clean, img, parseLongDate, slugify, uniqueSlugs } from "./util";

/** The interface uses no emoji. A few tool descriptions start lines with one; drop the glyphs, keep the words. */
function stripEmoji(text: string): string {
  return text
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/^[ \t]+/gm, "")
    .trim();
}

export type ToolKind = "shiny" | "web" | "local";
export type ToolCategory = "dashboard" | "demo" | "companion" | "reference" | "software";

/** Category labels, in the order the filter lists them. */
export const TOOL_CATEGORIES: { value: ToolCategory; label: string }[] = [
  { value: "dashboard", label: "Dashboard" },
  { value: "demo", label: "Project demo" },
  { value: "companion", label: "Paper companion" },
  { value: "reference", label: "Reference" },
  { value: "software", label: "Software" },
];

const KIND_LABELS: Record<ToolKind, string> = { shiny: "Shiny app", web: "Web tool", local: "Runs locally" };
export type ToolScale = "point" | "segment" | "area" | "route" | "resource";

export interface Tool {
  slug: string;
  title: string;
  description: string;
  kind: ToolKind;
  /** "Shiny app", "Web tool" or "Runs locally". */
  kindLabel: string;
  /** What the tool is for, from the data ("dashboard" when missing). */
  category: ToolCategory;
  categoryLabel: string;
  scale: ToolScale;
  /** Live tool URL, or the repository for software that runs locally. */
  url: string;
  /** Public source repository (GitHub), when there is one. */
  repo?: string;
  /** Extra versions of the tool, when the data lists them. */
  versions: { label: string; url: string }[];
  /** Public path of the optimized screenshot, if any (one tool has none). */
  image?: string;
  imageSize?: { width: number; height: number };
  /** ISO date from the data ("2024-01-15"). */
  date: string;
  /** Research area slugs tagged by hand in the data, added to the ones matched by rule (see research-areas.ts). */
  areaTags: string[];
  /** Year of `date`, for grouping. */
  year: number;
  dateLabel: string;
  /** The "project" field verbatim ("TxDOT 0-7051 Project"), or null when empty. */
  projectLabel: string | null;
  /** Slug of the linked project, or null. Set only on a shared project number or an exact title match. */
  projectSlug: string | null;
}

const KINDS: Record<string, ToolKind> = { shiny: "shiny", web: "web", local: "local" };
const SCALES: Record<string, ToolScale> = {
  point: "point",
  segment: "segment",
  area: "area",
  route: "route",
  resource: "resource",
};

/** Project slugs that can be matched by number, including a short form for "BTSCRP BTS-39". */
function numberAliases(): Map<string, string> {
  const aliases = new Map<string, string[]>();
  const add = (alias: string, slug: string) => aliases.set(alias, [...(aliases.get(alias) ?? []), slug]);
  for (const p of getProjects()) {
    if (!p.number) continue;
    const base = slugify(p.number);
    add(base, p.slug);
    if (base.startsWith("btscrp-")) add(base.slice("btscrp-".length), p.slug);
  }
  // Keep only aliases that point at exactly one project.
  const out = new Map<string, string>();
  for (const [alias, slugs] of aliases) if (new Set(slugs).size === 1) out.set(alias, slugs[0]);
  return out;
}

/** A project number ("0-7189", "NCHRP 17-113") or slug from the tool data, to the project's slug. */
function linkByKey(key: string, aliases: Map<string, string>): string | null {
  const k = slugify(key);
  return aliases.get(k) ?? getProjects().find((p) => p.slug === k)?.slug ?? null;
}

function linkProject(title: string, projectField: string, aliases: Map<string, string>): string | null {
  const text = `-${slugify(`${title} ${projectField}`)}-`;
  const hits = new Set<string>();
  for (const [alias, slug] of aliases) if (text.includes(`-${alias}-`)) hits.add(slug);
  if (hits.size === 1) return [...hits][0];
  if (hits.size > 1) return null;

  // Exact title match, allowing a leading code such as "FRA-HF-001 ".
  const t = slugify(title);
  const matches = getProjects().filter((p) => {
    const pt = slugify(p.title);
    return pt.length > 20 && (t === pt || (t.endsWith(`-${pt}`) && /\d/.test(t.slice(0, t.length - pt.length))));
  });
  return matches.length === 1 ? matches[0].slug : null;
}

function build(): Tool[] {
  const aliases = numberAliases();
  const slugs = uniqueSlugs(raw.map((r) => slugify(r.title, 8)));
  return raw.map((r, i) => {
    const kind = KINDS[r.type.trim().toLowerCase()] ?? "web";
    const category =
      TOOL_CATEGORIES.find((c) => "category" in r && c.value === clean(String(r.category)).toLowerCase()) ??
      TOOL_CATEGORIES[0];
    const image = clean(r.image) || undefined;
    const im = img(image);
    const links: { label: string; url: string }[] = [];
    for (const l of r.links) if (!links.some((x) => x.url === l.url)) links.push({ label: clean(l.label), url: clean(l.url) });
    return {
      slug: slugs[i],
      title: clean(r.title),
      description: stripEmoji(r.description),
      kind,
      kindLabel: KIND_LABELS[kind],
      category: category.value,
      categoryLabel: category.label,
      scale: SCALES[r.dataBranch.trim().toLowerCase()] ?? "resource",
      url: clean(r.latestProjectLink),
      repo: ("repo" in r && r.repo ? clean(r.repo) : "") || undefined,
      versions: links,
      image,
      imageSize: im && "width" in im && im.width ? { width: im.width, height: im.height! } : undefined,
      date: parseLongDate(r.date),
      year: Number(parseLongDate(r.date).slice(0, 4)),
      areaTags: "areas" in r && Array.isArray(r.areas) ? r.areas.map(clean).filter(Boolean) : [],
      dateLabel: r.date,
      projectLabel: clean(r.project) || null,
      // An explicit "linkedProject" (a project number or slug) wins over matching by name.
      projectSlug:
        ("linkedProject" in r && r.linkedProject ? linkByKey(String(r.linkedProject), aliases) : null) ??
        linkProject(r.title, r.project, aliases),
    };
  });
}

let cache: Tool[] | undefined;
const all = () => (cache ??= build());

/** All tools in the order of the source file. */
export function getTools(): Tool[] {
  return all();
}

export function getTool(slug: string): Tool | undefined {
  return all().find((t) => t.slug === slug);
}

export function getToolsForProject(slug: string): Tool[] {
  return all().filter((t) => t.projectSlug === slug);
}
