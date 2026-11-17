import { OG_CONTENT_TYPE, OG_SIZE, renderHomeCard } from "@/lib/seo/og-card";

export const alt = "AI for every mile of the road. AIT Lab, Texas State University";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image() {
  return renderHomeCard();
}
