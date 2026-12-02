"use client";

import { useEffect, useRef, useState } from "react";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/cn";

export type JumpArea = { slug: string; label: string; name: string; count: number };

/**
 * Sticky row of anchor pills, one per research area. Plain links, so it works without JavaScript.
 * With JavaScript the pill of the chapter on screen is marked and scrolled into view inside the row.
 */
export function JumpNav({ areas }: { areas: JumpArea[] }) {
  const [active, setActive] = useState<string | null>(null);
  const rowRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const els = areas.map((a) => document.getElementById(a.slug)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-160px 0px -60% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [areas]);

  useEffect(() => {
    const row = rowRef.current;
    if (!row || !active) return;
    const pill = row.querySelector<HTMLElement>(`[data-slug="${active}"]`);
    if (!pill) return;
    const target = pill.offsetLeft - (row.clientWidth - pill.clientWidth) / 2;
    row.scrollTo({ left: Math.max(0, target), behavior: "auto" });
  }, [active]);

  return (
    <nav aria-label="Research areas" className="sticky top-16 z-30 border-b border-line bg-bg">
      <Container>
        <ul ref={rowRef} className="m-0 flex list-none gap-2 overflow-x-auto p-0 py-3 [scrollbar-width:thin]">
          {areas.map((a) => {
            const on = active === a.slug;
            return (
              <li key={a.slug} className="shrink-0">
                <a
                  href={`#${a.slug}`}
                  data-slug={a.slug}
                  title={a.name}
                  aria-current={on ? "location" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border-2 px-4 text-small font-medium transition-colors duration-150 ease-road active:translate-y-px",
                    on
                      ? "border-paint bg-paint text-on-paint"
                      : "border-line-strong text-ink hover:border-ink hover:bg-surface",
                  )}
                >
                  <span>{a.label}</span>
                  <span className={cn("font-mono text-meta tabular", on ? "text-on-paint" : "text-ink-3")}>{a.count}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </Container>
    </nav>
  );
}
