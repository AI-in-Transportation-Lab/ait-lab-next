"use client";

import { useEffect, useRef } from "react";

/**
 * A horizontally scrollable region that starts scrolled to the right edge. Used for the papers-per-year chart,
 * where the latest year (the highlighted bar) is on the right and would otherwise be off screen on a phone.
 */
export function ScrollEnd({ children, className, label }: { children: React.ReactNode; className?: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);
  return (
    <div ref={ref} className={className} tabIndex={0} role="region" aria-label={label}>
      {children}
    </div>
  );
}
