import type { ReactNode } from "react";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/** Lines rise out of a mask once. Transform only, so the text is in the HTML and visible without JS. */
const RISE = `
@keyframes hx-rise { from { transform: translateY(105%); } to { transform: none; } }
@keyframes hx-up { from { transform: translateY(16px); } to { transform: none; } }
.hx-line > span { display: block; animation: hx-rise 900ms cubic-bezier(0.16,1,0.3,1) both; }
.hx-up { animation: hx-up 800ms cubic-bezier(0.16,1,0.3,1) both; }
@media (prefers-reduced-motion: reduce) { .hx-line > span, .hx-up { animation: none; } }
`;

/**
 * The hero's words: the page's one H1, the lead and the two buttons. Server HTML, legible without JS.
 * `lines` are the two halves of the H1; `after` sits under the buttons (a small data line, a link).
 */
export function HeroCopy({
  lines = ["AI for every", "way we move"],
  lead = "At Texas State University, we turn data into evidence that helps agencies make the whole transportation system safer.",
  after,
  className,
}: {
  lines?: [string, string];
  lead?: ReactNode;
  after?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("relative max-w-[40rem]", className)}>
      <style>{RISE}</style>
      <h1
        id="hero-title"
        style={{ fontSize: "clamp(52px, min(6.6vw, 13dvh), 124px)" }}
        className="type-hero text-ink"
      >
        <span className="hx-line block overflow-hidden pb-[0.06em]">
          <span style={{ animationDelay: "60ms" }}>{lines[0]}</span>
        </span>
        <span className="hx-line block overflow-hidden pb-[0.06em]">
          <span style={{ animationDelay: "160ms" }}>{lines[1]}</span>
        </span>
      </h1>
      <p className="hx-up type-lead mt-5 max-w-[38ch] text-ink-2" style={{ animationDelay: "380ms" }}>
        {lead}
      </p>
      <div className="hx-up mt-7 flex flex-wrap gap-3" style={{ animationDelay: "480ms" }}>
        <Button href="/projects" size="lg" iconEnd={<ArrowRight size={20} weight="bold" aria-hidden="true" />}>
          Projects
        </Button>
        <Button href="/tools" size="lg" variant="secondary">
          Tools
        </Button>
      </div>
      {after ? (
        <div className="hx-up mt-8" style={{ animationDelay: "560ms" }}>
          {after}
        </div>
      ) : null}
    </div>
  );
}

/**
 * The first-viewport section every canvas hero shares. It slides up under the 65px nav (the nav reads
 * `#hero-sequence` and goes transparent over it, as it does over the 3D hero) and is one screen tall.
 */
export function HeroSection({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section
      id="hero-sequence"
      aria-labelledby="hero-title"
      className={cn("relative isolate -mt-[65px] overflow-hidden border-b border-line bg-bg", className)}
    >
      {children}
    </section>
  );
}

/**
 * Where a canvas sits: behind the text at reduced strength on phones and tablets, in the right part of the
 * hero from lg up. A same-hue scrim (page color to transparent) keeps the words legible over it.
 */
export function CanvasLayer({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      <div className={"absolute inset-0 opacity-60 lg:left-[40%] lg:opacity-100"}>{children}</div>
      {/* Phones: wash the top half, where the words are. Desktop: soften the canvas's left edge. */}
      <div className="absolute inset-0 bg-linear-to-b from-bg/90 via-bg/60 via-55% to-bg/0 lg:hidden" />
      <div className="absolute inset-y-0 left-[40%] hidden w-24 bg-linear-to-r from-bg to-bg/0 lg:block" />
    </div>
  );
}
