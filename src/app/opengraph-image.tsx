import { OG_CONTENT_TYPE, OG_SIZE, renderHomeCard } from "@/lib/seo/og-card";

export const alt = "AI for every way we move. AIT Lab, Texas State University, beside a dithered aerial view of an intersection.";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image() {
  return renderHomeCard();
}
