import { sponsorBand, sponsorInitials } from "@/components/projects/project-meta";
import { getProject } from "@/lib/data/projects";
import type { Tool } from "@/lib/data/tools";
import { hostOf, type ToolItem } from "./tool-card";

/** Server only: resolves the linked project into a serializable tool. */
export function toToolItem(t: Tool): ToolItem {
  const p = t.projectSlug ? getProject(t.projectSlug) : undefined;
  return {
    slug: t.slug,
    title: t.title,
    description: t.description,
    kind: t.kind,
    kindLabel: t.kindLabel,
    scale: t.scale,
    url: t.url,
    versions: t.versions.filter((v) => v.url && v.url !== t.url),
    image: t.image,
    imageSize: t.imageSize,
    dateLabel: t.dateLabel,
    host: hostOf(t.url),
    haystack: [t.title, t.description, t.kindLabel, t.projectLabel ?? ""].join(" ").toLowerCase(),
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

