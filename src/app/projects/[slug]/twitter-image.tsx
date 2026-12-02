import { getProjectSlugs } from "@/lib/data/projects";
import { OG_CONTENT_TYPE, OG_SIZE } from "@/lib/seo/og-card";
import { projectCard } from "@/lib/seo/og-detail";

export const alt = "AIT Lab research project";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export function generateStaticParams() {
  return getProjectSlugs().map((slug) => ({ slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return projectCard(slug);
}
