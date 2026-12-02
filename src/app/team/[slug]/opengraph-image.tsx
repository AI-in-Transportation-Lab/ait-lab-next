import { getPersonSlugs } from "@/lib/data/team";
import { OG_CONTENT_TYPE, OG_SIZE } from "@/lib/seo/og-card";
import { personCard } from "@/lib/seo/og-detail";

export const alt = "AIT Lab team member";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export function generateStaticParams() {
  return getPersonSlugs().map((slug) => ({ slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return personCard(slug);
}
