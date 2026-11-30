"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { CaretDown, CaretLeft, CaretRight } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";

type Option = { key: string; name: string; live: boolean };

const step =
  "inline-flex size-10 shrink-0 items-center justify-center rounded border-2 border-line-strong text-ink " +
  "transition-colors duration-150 ease-road hover:border-ink hover:bg-surface " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paint";

/**
 * Review bar for /hero-preview/[variant]: a dropdown of every hero, previous and next buttons, and the
 * [ and ] keys. Fixed to the bottom of the viewport so it stays clear of the hero copy.
 */
export function HeroSwitcher({ current, options }: { current: string; options: Option[] }) {
  const router = useRouter();
  const i = Math.max(0, options.findIndex((o) => o.key === current));
  const prev = options[(i - 1 + options.length) % options.length];
  const next = options[(i + 1) % options.length];
  const go = (key: string) => router.push(`/hero-preview/${key}`);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "[") router.push(`/hero-preview/${prev.key}`);
      if (e.key === "]") router.push(`/hero-preview/${next.key}`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, prev.key, next.key]);

  return (
    <div
      role="region"
      aria-label="Hero preview switcher"
      className="fixed inset-x-4 bottom-4 z-50 flex items-center gap-2 rounded border-2 border-line-strong bg-raised p-2 sm:inset-x-auto sm:right-6 sm:bottom-6"
    >
      <Link href={`/hero-preview/${prev.key}`} className={step} aria-label={`Previous: ${prev.name}`}>
        <CaretLeft size={18} weight="bold" aria-hidden="true" />
      </Link>
      <label className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
        <span className="sr-only">Hero variant</span>
        <select
          value={current}
          onChange={(e) => go(e.target.value)}
          className={cn(
            "h-10 w-full cursor-pointer appearance-none truncate rounded border-2 border-line-strong bg-bg pr-9 pl-3",
            "text-[15px] font-semibold text-ink transition-colors duration-150 ease-road hover:border-ink",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paint",
          )}
        >
          {options.map((o) => (
            <option key={o.key} value={o.key}>
              {o.live ? `${o.name} (live)` : o.name}
            </option>
          ))}
        </select>
        <CaretDown
          size={16}
          weight="bold"
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2"
        />
      </label>
      <Link href={`/hero-preview/${next.key}`} className={step} aria-label={`Next: ${next.name}`}>
        <CaretRight size={18} weight="bold" aria-hidden="true" />
      </Link>
      <span className="hidden pr-1 pl-1 font-mono text-xs text-ink-2 lg:inline">
        {i + 1} of {options.length}
      </span>
    </div>
  );
}
