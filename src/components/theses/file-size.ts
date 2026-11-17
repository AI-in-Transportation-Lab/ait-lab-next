import { statSync } from "node:fs";
import path from "node:path";

/**
 * Human size of a file under /public, read at build time. Returns undefined when the
 * file is missing. Server only.
 */
export function publicFileSize(url: string): string | undefined {
  try {
    const rel = decodeURI(url).replace(/^\//, "");
    const bytes = statSync(path.join(process.cwd(), "public", rel)).size;
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  } catch {
    return undefined;
  }
}
