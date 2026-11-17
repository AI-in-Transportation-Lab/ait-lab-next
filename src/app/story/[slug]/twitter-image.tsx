import { getStorySlugs } from "@/lib/data/stories";
import { OG_CONTENT_TYPE, OG_SIZE } from "@/lib/seo/og-card";
import { storyCard } from "@/lib/seo/og-detail";

export const alt = "AIT Lab paper story";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export function generateStaticParams() {
  return getStorySlugs().map((slug) => ({ slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return storyCard(slug);
}
