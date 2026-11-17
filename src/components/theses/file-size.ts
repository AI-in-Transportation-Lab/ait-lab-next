import sizes from "@/data/public-file-sizes.json";

const table: Record<string, number> = sizes;

/**
 * Human size of a downloadable file under /public, from src/data/public-file-sizes.json
 * (written by scripts/file-sizes.mjs before every build). Returns undefined when the file is unknown.
 */
export function publicFileSize(url: string): string | undefined {
  let key = url;
  try {
    key = decodeURI(url);
  } catch {
    /* keep raw */
  }
  const bytes = table[key.startsWith("/") ? key : `/${key}`];
  if (bytes === undefined) return undefined;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
