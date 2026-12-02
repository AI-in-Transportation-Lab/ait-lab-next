import type { Metadata } from "next";
import { absoluteUrl, siteName, siteNoindex } from "./site";

export type BuildMetadataInput = {
  /** Page title. The root layout template adds " · AIT Lab". */
  title: string;
  /** One or two plain sentences. Unique per page. */
  description: string;
  /** Path of the page, for example "/projects/0-7301". Used for the canonical URL. */
  path: string;
  /**
   * Social image. Omit it: every route has its own opengraph-image and twitter-image file, which Next
   * attaches by itself. Passing one here replaces that card.
   */
  image?: { url: string; width?: number; height?: number; alt?: string } | string;
  type?: "website" | "article";
  /** ISO dates, only for type "article". */
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
  /** Set true for pages that should not be indexed. */
  noindex?: boolean;
};

/** Cut at a word boundary so search results do not truncate mid-word. */
function clamp(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const at = cut.lastIndexOf(" ");
  return `${cut.slice(0, at > max * 0.6 ? at : cut.length).replace(/[\s,;:.\-(]+$/, "")}\u2026`;
}

/** Build a full Next Metadata object: title, description, canonical, Open Graph, Twitter. */
export function buildMetadata({
  title,
  description,
  path,
  image,
  type = "website",
  publishedTime,
  modifiedTime,
  authors,
  noindex,
}: BuildMetadataInput): Metadata {
  const url = absoluteUrl(path);
  // Without an explicit image, Next attaches the opengraph-image and twitter-image files that sit in the
  // page's own route segment (every route has one). An explicit image replaces them, so pass one only
  // when a page really needs a different picture.
  const img = typeof image === "string" ? { url: image } : image;
  const images = img
    ? [
        {
          url: img.url,
          width: img.width,
          height: img.height,
          alt: img.alt ?? title,
        },
      ]
    : undefined;

  const shortTitle = clamp(title, 60);
  description = clamp(description, 160);
  return {
    title: shortTitle,
    description,
    alternates: { canonical: url },
    robots: noindex || siteNoindex ? { index: false, follow: false } : undefined,
    openGraph: {
      title,
      description,
      url,
      siteName,
      locale: "en_US",
      type,
      ...(type === "article"
        ? { publishedTime, modifiedTime, authors }
        : {}),
      ...(images ? { images } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(images ? { images: images.map((i) => i.url) } : {}),
    },
  };
}
