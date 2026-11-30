import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { signFrameClass } from "@/components/ui/guide-sign";
import { getProjects } from "@/lib/data/projects";
import { getResearchAreas } from "@/lib/research-areas";
import { cn } from "@/lib/cn";
import { sponsorBand } from "../band";
import { HeroSection } from "./hero-frame";
import { SignalBoard, type SignalArea } from "./signal-board";
import SignalRoad from "./signal-road";

/** Lines rise out of a mask once. Transform only, so the words are in the HTML and visible without JS. */
const RISE = `
@keyframes sg-rise { from { transform: translateY(105%); } to { transform: none; } }
@keyframes sg-up { from { transform: translateY(14px); } to { transform: none; } }
.sg-line > span { display: block; animation: sg-rise 900ms cubic-bezier(0.16,1,0.3,1) both; }
.sg-up { animation: sg-up 800ms cubic-bezier(0.16,1,0.3,1) both; }
@media (prefers-reduced-motion: reduce) { .sg-line > span, .sg-up { animation: none; } }
`;

/** A zigzag drawn across a unit box and stretched to the member's depth, as a mask (color comes from the token). */
const zig = (d: string, vb: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${vb}' preserveAspectRatio='none'><path d='${d}' fill='none' stroke='black' stroke-width='1.5' vector-effect='non-scaling-stroke'/></svg>`,
  )}")`;
const ZIG_X = zig("M0 0 L14 100 L28 0", "0 0 28 100");
const ZIG_Y = zig("M0 0 L100 14 L0 28", "0 0 100 28");

/**
 * Lattice lacing for the truss (along x) or a post (along y). The pitch stays fixed at any length: the
 * mask tile is 28px along the member and the member's full depth across it.
 */
function Lattice({ axis }: { axis: "x" | "y" }) {
  const x = axis === "x";
  const img = x ? ZIG_X : ZIG_Y;
  return (
    <span
      aria-hidden="true"
      className="absolute inset-0 bg-line-strong"
      style={{
        maskImage: img,
        WebkitMaskImage: img,
        maskSize: x ? "28px 100%" : "100% 28px",
        WebkitMaskSize: x ? "28px 100%" : "100% 28px",
        maskRepeat: x ? "repeat-x" : "repeat-y",
        WebkitMaskRepeat: x ? "repeat-x" : "repeat-y",
      }}
    />
  );
}

/**
 * Home hero, sign bridge. A freeway gantry spans the whole viewport: a lattice truss across the top, a post
 * at each edge, and two guide signs hung from it. The first sign carries the page's H1, the lead and the two
 * buttons, with an exit tab; the second holds a message board that steps through the nine research areas
 * (each one links to its chapter on /research) with route shields for its recent projects. Under the
 * catwalk the posts stand on the shoulders of a road drawn in perspective, and that road runs on past the
 * bottom of the hero, its lanes thinning into the page above the next section.
 */
export function SignalHero() {
  const projects = new Map(getProjects().map((p) => [p.slug, p]));
  const areas: SignalArea[] = getResearchAreas().map((a) => {
    const list = a.projectSlugs
      .map((s) => projects.get(s))
      .filter((p) => p !== undefined);
    const numbered = [
      ...list.filter((p) => p.status === "ongoing"),
      ...list.filter((p) => p.status !== "ongoing"),
    ].filter((p) => p.number);
    return {
      slug: a.slug,
      name: a.name,
      count: list.length,
      shields: numbered.slice(0, 3).map((p) => ({
        slug: p.slug,
        number: p.number!,
        band: sponsorBand(p.sponsor),
      })),
    };
  });

  // Posts and the hangers share one steel style. Post centres (7, 14, 20px) are mirrored in signal-road.tsx.
  const post =
    "absolute top-0 -bottom-14 w-2.5 border-x-2 border-line-strong sm:w-3 lg:w-4";

  return (
    <HeroSection className="flex min-h-svh flex-col overflow-x-clip! overflow-y-visible! border-b-0">
      <style>{RISE}</style>

      {/* The bridge: truss, signs and catwalk. Posts run from the top chord to the ground line below. */}
      <div className="relative mt-[calc(65px+1rem)] lg:mt-[calc(65px+1.5rem)]">
        <div
          aria-hidden="true"
          className={cn(post, "left-0.5 sm:left-2 lg:left-3")}
        >
          <Lattice axis="y" />
          <span className="absolute -bottom-px -left-1.5 h-1.5 w-[calc(100%+0.75rem)] bg-line-strong" />
        </div>
        <div
          aria-hidden="true"
          className={cn(post, "right-0.5 sm:right-2 lg:right-3")}
        >
          <Lattice axis="y" />
          <span className="absolute -bottom-px -left-1.5 h-1.5 w-[calc(100%+0.75rem)] bg-line-strong" />
        </div>
        {/* Truss: two chords and a lattice web, edge to edge. */}
        <div
          aria-hidden="true"
          className="relative h-6 border-y-2 border-line-strong lg:h-8"
        >
          <Lattice axis="x" />
        </div>

        <Container className="relative">
          <div className="grid gap-y-5 pt-5 lg:grid-cols-12 lg:gap-x-5 lg:px-2">
            {/* Sign one: the words. */}
            <div className="relative flex lg:col-span-8">
              <Hangers />
              <div
                className={cn(
                  "sign-scope relative flex-1 rounded-sign px-6 pb-8 pt-9 sm:px-10 sm:pb-10 sm:pt-11 lg:px-12 lg:pb-12 lg:pt-12",
                  signFrameClass,
                )}
              >
                {/* Exit tab, standing on the sign's top edge in front of the truss. */}
                <p
                  className={cn(
                    "absolute bottom-[calc(100%-2px)] right-8 rounded-t-[10px] bg-sign px-5 pb-1.5 pt-2.5 font-display text-[20px] font-bold leading-none text-sign-ink sm:right-12 sm:text-[22px]",
                    "before:pointer-events-none before:absolute before:inset-x-2 before:top-2 before:bottom-0 before:rounded-t-[6px] before:border-2 before:border-b-0 before:border-sign-ink before:content-['']",
                  )}
                >
                  <span className="relative">Texas State University</span>
                </p>
                <div className="relative flex items-start justify-between gap-6">
                  <h1
                    id="hero-title"
                    style={{
                      fontSize: "clamp(52px, min(7.4vw, 12dvh), 124px)",
                    }}
                    className="type-hero text-sign-ink"
                  >
                    <span className="sg-line block overflow-hidden pb-[0.06em]">
                      <span style={{ animationDelay: "60ms" }}>
                        AI for every
                      </span>
                    </span>
                    <span className="sg-line block overflow-hidden pb-[0.06em]">
                      <span style={{ animationDelay: "160ms" }}>
                        way we move
                      </span>
                    </span>
                  </h1>
                  <ArrowUpRight
                    size={88}
                    weight="bold"
                    aria-hidden="true"
                    className="hidden shrink-0 text-sign-ink sm:block lg:size-[104px]"
                  />
                </div>
                <p
                  className="sg-up type-lead relative mt-5 max-w-[40ch] text-ink-2"
                  style={{ animationDelay: "380ms" }}
                >
                  At Texas State University, we turn data into evidence that
                  helps agencies make the whole transportation system safer.
                </p>
                <div
                  className="sg-up relative mt-7 flex flex-wrap gap-3"
                  style={{ animationDelay: "480ms" }}
                >
                  <Button
                    href="/projects"
                    size="lg"
                    iconEnd={
                      <ArrowRight size={20} weight="bold" aria-hidden="true" />
                    }
                  >
                    Projects
                  </Button>
                  <Button href="/tools" size="lg" variant="secondary">
                    Tools
                  </Button>
                </div>
              </div>
            </div>

            {/* Sign two: the research areas on a message board. */}
            <div className="relative flex lg:col-span-4">
              <Hangers />
              <div
                className={cn(
                  "sign-scope relative flex flex-1 flex-col rounded-sign px-6 pb-6 pt-7 sm:px-8 lg:px-8 lg:pb-8 lg:pt-9",
                  signFrameClass,
                )}
              >
                <Link
                  href="/research"
                  className="group/sign relative mb-4 flex items-start justify-between gap-4 rounded text-sign-ink"
                >
                  <span className="flex flex-col gap-1">
                    <span className="type-h3 text-sign-ink">Research</span>
                    <span className="text-small font-medium text-ink-2">
                      {areas.length} areas, one system
                    </span>
                  </span>
                  <ArrowUpRight
                    size={40}
                    weight="bold"
                    aria-hidden="true"
                    className="shrink-0 transition-transform duration-150 ease-road group-hover/sign:-translate-y-0.5 group-hover/sign:translate-x-0.5 motion-reduce:transition-none"
                  />
                </Link>
                <SignalBoard areas={areas} />
              </div>
            </div>
          </div>
        </Container>

        {/* Catwalk under the signs: deck, rail and balusters, edge to edge. */}
        <div
          aria-hidden="true"
          className="mt-4 h-3.5 border-y-2 border-line-strong"
        >
          <svg
            className="block h-full w-full text-line-strong"
            aria-hidden="true"
          >
            <defs>
              <pattern
                id="sg-catwalk"
                width="18"
                height="10"
                patternUnits="userSpaceOnUse"
              >
                <path d="M9 0 V10" stroke="currentColor" strokeWidth={1.5} />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#sg-catwalk)" />
          </svg>
        </div>
      </div>

      {/* The road. Its canvas runs 104px (48px on phones) past the hero's bottom edge and fades out there. */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative min-h-32 flex-1"
      >
        <div className="absolute inset-x-0 top-0 -bottom-12 md:-bottom-26">
          <SignalRoad />
        </div>
      </div>
    </HeroSection>
  );
}

/** Two short brackets from the truss's bottom chord down to a sign's top edge. */
function Hangers() {
  const bar = "absolute bottom-full h-5 w-2 border-x-2 border-line-strong";
  return (
    <>
      <span aria-hidden="true" className={cn(bar, "left-[14%]")} />
      <span
        aria-hidden="true"
        className={cn(bar, "left-[52%] lg:left-[46%]")}
      />
    </>
  );
}
