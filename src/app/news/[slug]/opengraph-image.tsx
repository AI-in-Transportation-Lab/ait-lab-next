import { getNewsSlugs } from "@/lib/data/news";
import { OG_CONTENT_TYPE, OG_SIZE } from "@/lib/seo/og-card";
import { newsCard } from "@/lib/seo/og-detail";

export const alt = "AIT Lab news article";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export function generateStaticParams() {
  return getNewsSlugs().map((slug) => ({ slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return newsCard(slug);
}
