import { OG_CONTENT_TYPE, OG_SIZE, renderHomeCard } from "@/lib/seo/og-card";

export const alt = "We study why crashes happen. AIT Lab, Texas State University";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image() {
  return renderHomeCard();
}
