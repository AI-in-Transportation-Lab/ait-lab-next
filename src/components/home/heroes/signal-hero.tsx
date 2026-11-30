import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { signFrameClass } from "@/components/ui/guide-sign";
import { Container } from "@/components/ui/container";
import { getResearchAreas } from "@/lib/research-areas";
import { cn } from "@/lib/cn";
import { HeroCopy, HeroSection } from "./hero-frame";
import { MessageBoardLazy } from "./lazy";

/** The overhead truss, drawn as two chords and a zigzag web. */
function Truss() {
  const bays = 16;
  const d = Array.from({ length: bays }, (_, i) => {
    const x0 = (i * 100) / bays;
    const x1 = ((i + 1) * 100) / bays;
    return i % 2 ? `M${x0} 2 L${x1} 22` : `M${x0} 22 L${x1} 2`;
  }).join(" ");
  return (
    <svg aria-hidden="true" viewBox="0 0 100 24" preserveAspectRatio="none" className="block h-7 w-full text-line-strong">
      <path d={`M0 2 H100 M0 22 H100 ${d}`} fill="none" stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/**
 * Home hero, guide sign: the words on the left, and on the right an overhead gantry carrying one guide sign
 * with a message board set into it. The board cycles through the research areas (read from the data);
 * nothing else moves.
 */
export function SignalHero() {
  const areas = getResearchAreas().map((a) => a.name);
  return (
    <HeroSection>
      <Container className="grid min-h-[min(100svh,60rem)] items-center gap-x-12 gap-y-14 pt-[calc(65px+3rem)] pb-16 lg:grid-cols-12 lg:pt-[65px]">
        <HeroCopy className="lg:col-span-5" />
        <div className="relative lg:col-span-7">
          {/* Posts run from the beam to below the fold of the panel, like the uprights of a gantry. */}
          <div aria-hidden="true" className="absolute -bottom-16 left-0 top-0 w-3 border-x-2 border-line-strong" />
          <div aria-hidden="true" className="absolute -bottom-16 right-0 top-0 w-3 border-x-2 border-line-strong" />
          <Truss />
          <div className="px-6 pt-5 sm:px-10">
            <Link
              href="/research"
              className={cn(
                "group/sign relative block rounded-sign bg-sign px-7 pb-8 pt-7 text-sign-ink sm:px-10 sm:pb-10 sm:pt-9",
                "transition-colors duration-150 ease-road hover:bg-sign-hover",
                signFrameClass,
              )}
            >
              <span className="relative flex items-start justify-between gap-6">
                <span className="flex flex-col gap-1">
                  <span className="type-h2 text-sign-ink">Research</span>
                  <span className="text-body font-medium text-sign-ink">{areas.length} areas, one system</span>
                </span>
                <ArrowUpRight
                  size={56}
                  weight="bold"
                  aria-hidden="true"
                  className="shrink-0 transition-transform duration-150 ease-road group-hover/sign:-translate-y-0.5 group-hover/sign:translate-x-0.5 motion-reduce:transition-none"
                />
              </span>
              <span
                aria-hidden="true"
                className="relative mt-6 block aspect-[2.2/1] overflow-hidden rounded border-2 border-sign-ink/60 bg-ink sm:aspect-[2.8/1] dark:bg-raised"
              >
                {/* Without JavaScript, the first area as plain type. The board draws over it. */}
                <span className="absolute inset-0 flex items-center justify-center px-6 text-center font-display text-[clamp(20px,3vw,34px)] font-bold leading-tight text-paint">
                  {areas[0]}
                </span>
                <MessageBoardLazy messages={areas} />
              </span>
            </Link>
          </div>
          <p className="sr-only">Research areas: {areas.join(", ")}.</p>
        </div>
      </Container>
    </HeroSection>
  );
}
