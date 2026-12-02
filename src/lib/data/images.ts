import manifest from "@/data/image-manifest.json";

export type ImageSize = { width: number; height: number };
/** Size plus the image's average colour as hex (scripts/image-colors.mjs). Paints the box while the image loads. */
export type ImageMeta = ImageSize & { color?: string };

const sizes = manifest as Record<string, ImageMeta>;

/**
 * Reserved dimensions for an optimized image, so pages can pass width and height
 * to next/image. Accepts the public path with the .webp extension, the old
 * .png/.jpg path, or a percent-encoded path. Returns undefined for unknown files
 * (documents, remote images).
 */
export function getImageSize(src: string): ImageSize | undefined {
  const m = getImageMeta(src);
  return m ? { width: m.width, height: m.height } : undefined;
}

/** Same lookup as getImageSize, with the placeholder colour. */
export function getImageMeta(src: string): ImageMeta | undefined {
  if (!src) return undefined;
  let key = src;
  try {
    key = decodeURI(src);
  } catch {
    /* keep raw */
  }
  return sizes[key] ?? sizes[key.replace(/\.(png|jpe?g|gif)$/i, ".webp")];
}

/** Every optimized image path, for tests and scripts. */
export function getImagePaths(): string[] {
  return Object.keys(sizes);
}
