import { OG_CONTENT_TYPE, OG_SIZE, renderSectionCard } from "@/lib/seo/og-card";
import { getSectionCard, sectionAlt } from "@/lib/seo/og-sections";

export const alt = sectionAlt("publications");
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image() {
  return renderSectionCard(await getSectionCard("publications"));
}
