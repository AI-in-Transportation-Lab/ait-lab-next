import { notFound } from "next/navigation";
import { longRange, sponsorBand, sponsorInitials } from "@/components/projects/project-meta";
import { getNewsItem } from "@/lib/data/news";
import { getProject } from "@/lib/data/projects";
import { getStory } from "@/lib/data/stories";
import { getPerson } from "@/lib/data/team";
import { renderNewsCard, renderPersonCard, renderProjectCard, renderStoryCard } from "./og-card";

export async function projectCard(slug: string) {
  const p = getProject(slug);
  if (!p) notFound();
  return renderProjectCard({
    number: p.number,
    title: p.title,
    sponsor: p.sponsor,
    range: longRange(p),
    status: p.status,
    band: sponsorBand(p.sponsor),
    initials: sponsorInitials(p.sponsor === "Other" ? "" : p.sponsor) || "AIT",
    path: `/projects/${p.slug}`,
  });
}

export async function storyCard(slug: string) {
  const s = getStory(slug);
  if (!s) notFound();
  return renderStoryCard({
    title: s.title,
    authors: s.authors.map((a) => a.name),
    venue: s.venue ?? s.category,
    year: s.year,
    image: s.featured_image,
    path: `/story/${s.slug}`,
  });
}

export async function newsCard(slug: string) {
  const n = getNewsItem(slug);
  if (!n?.hasArticle) notFound();
  const md = /!\[[^\]]*\]\(\s*(\/[^)\s]+)/.exec(n.bodyMarkdown ?? "");
  return renderNewsCard({
    headline: n.headline ?? n.description,
    dateLabel: n.dateLabel,
    image: n.gallery[0]?.src ?? md?.[1],
    path: `/news/${n.slug}`,
  });
}

export async function personCard(slug: string) {
  const p = getPerson(slug);
  if (!p) notFound();
  return renderPersonCard({ name: p.name, role: p.label, image: p.image, path: `/team/${p.slug}` });
}
