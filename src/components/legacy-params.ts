"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * One rule per query param the previous site used.
 * `to` is the canonical name here (omit it to drop the param). `map` rewrites the value; returning "" drops it.
 * A rule with `from === to` only normalizes the value.
 */
export type LegacyRule = { from: string; to?: string; map?: (value: string) => string };

export const slugValue = (v: string) =>
  v
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** "all" meant no filter on the old site. */
export const unlessAll = (map: (v: string) => string = (v) => v) => (v: string) =>
  v.trim().toLowerCase() === "all" ? "" : map(v);

/**
 * Rewrites the old site's query params to the current names once, on mount, with router.replace.
 * Old params with no equivalent (page, perPage, tab, year) are dropped. A canonical param already in the URL wins.
 */
export function useLegacyParams(rules: LegacyRule[]) {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    let changed = false;
    for (const r of rules) {
      const raw = params.get(r.from);
      if (raw === null) continue;
      const to = r.to ?? null;
      const value = r.map ? r.map(raw) : raw;
      if (to === r.from) {
        if (value === raw) continue;
        if (value) params.set(to, value);
        else params.delete(to);
        changed = true;
        continue;
      }
      params.delete(r.from);
      if (to && value && !params.has(to)) params.set(to, value);
      changed = true;
    }
    if (!changed) return;
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
