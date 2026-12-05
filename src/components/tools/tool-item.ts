import { sponsorBand, sponsorInitials } from "@/components/projects/project-meta";
import { getProject } from "@/lib/data/projects";
import type { Tool } from "@/lib/data/tools";
import { getResearchAreas } from "@/lib/research-areas";
import { STAGE_TONES } from "@/components/ui/laptop-frame";
import type { ToolItem } from "./tool-card";

/** A stable 0..STAGE_TONES-1 pick from the slug, so a tool keeps its stage colour across pages and builds. */
function toneOf(slug: string): number {
  let h = 0;
  for (const c of slug) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % STAGE_TONES;
}

/**
 * Spreads stage tones over a list shown in a three-column grid: each tool starts from its slug's tone and steps
 * on until the tone differs from its left neighbour and from the tool above it, so no two touching cards match.
 */
export function spreadTones(items: ToolItem[]): ToolItem[] {
  const out: ToolItem[] = [];
  items.forEach((t, i) => {
    let tone = t.tone;
    for (let k = 0; k < STAGE_TONES && (tone === out[i - 1]?.tone || tone === out[i - 3]?.tone); k++) {
      tone = (tone + 1) % STAGE_TONES;
    }
    out.push({ ...t, tone });
  });
  return out;
}

let areaIndex: Map<string, string[]> | undefined;

/** Tool slug to the slugs of the research areas it belongs to (see src/lib/research-areas.ts). */
function areasOf(slug: string): string[] {
  if (!areaIndex) {
    areaIndex = new Map();
    for (const a of getResearchAreas()) {
      for (const s of a.toolSlugs) areaIndex.set(s, [...(areaIndex.get(s) ?? []), a.slug]);
    }
  }
  return areaIndex.get(slug) ?? [];
}

/** Server only: resolves the linked project and research areas into a serializable tool. */
export function toToolItem(t: Tool): ToolItem {
  const p = t.projectSlug ? getProject(t.projectSlug) : undefined;
  return {
    slug: t.slug,
    title: t.title,
    description: t.description,
    kind: t.kind,
    kindLabel: t.kindLabel,
    category: t.category,
    categoryLabel: t.categoryLabel,
    scale: t.scale,
    url: t.url,
    repo: t.repo,
    versions: t.versions.filter((v) => v.url && v.url !== t.url),
    image: t.image,
    imageSize: t.imageSize,
    date: t.date,
    dateLabel: t.dateLabel,
    year: t.year,
    areas: areasOf(t.slug),
    tone: toneOf(t.slug),
    haystack: [t.title, t.description, t.kindLabel, t.categoryLabel, t.projectLabel ?? ""].join(" ").toLowerCase(),
    project: p
      ? {
          slug: p.slug,
          number: p.number,
          initials: sponsorInitials(p.sponsor),
          band: sponsorBand(p.sponsor),
          label: p.number ? `Project ${p.number}` : "Project page",
        }
      : null,
  };
}
