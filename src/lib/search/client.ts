import { prepare, type Entry } from "./score";
import type { SearchIndex } from "./types";

let cache: Promise<Entry[]> | null = null;

/** Fetch /search-index once per page load. A failure clears the cache so a retry refetches. */
export function loadIndex(): Promise<Entry[]> {
  if (!cache) {
    cache = fetch("/search-index")
      .then((r) => {
        if (!r.ok) throw new Error(`Search index returned ${r.status}`);
        return r.json() as Promise<SearchIndex>;
      })
      .then((d) => prepare(d.items))
      .catch((err) => {
        cache = null;
        throw err;
      });
  }
  return cache;
}

/** Warm the cache without surfacing errors. */
export function prefetchIndex(): void {
  loadIndex().catch(() => {});
}
