import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { HeroSection } from "./hero-frame";
import { PointsSceneLazy } from "./lazy";

/** Lines rise out of a mask once, the lead and buttons follow. Transform only: the words are in the HTML. */
const RISE = `
@keyframes pt-rise { from { transform: translateY(105%); } to { transform: none; } }
@keyframes pt-up { from { transform: translateY(16px); } to { transform: none; } }
.pt-line { display: block; overflow: hidden; padding-bottom: 0.06em; }
.pt-line > span { display: block; animation: pt-rise 900ms cubic-bezier(0.16,1,0.3,1) both; }
.pt-up { animation: pt-up 800ms cubic-bezier(0.16,1,0.3,1) both; }
@media (min-width: 640px) { .pt-line { display: inline-block; vertical-align: top; } }
@media (prefers-reduced-motion: reduce) { .pt-line > span, .pt-up { animation: none; } }
`;

/**
 * Home hero, point field: the road ahead. One line of display type across the top, and below it a stack
 * interchange drawn in about 130,000 points, the way a LiDAR scan of a corridor looks, seen from a low
 * camera looking up the freeway. The freeway runs toward you and on down past the fold, where the points
 * thin out into the page, so the hero hands over to the next section without an edge. Scrolling carries
 * the camera forward toward the interchange.
 *
 * The canvas covers the whole hero and keeps itself clear of the words, which it finds by `data-points-copy`.
 */
export function PointsHero() {
  return (
    <HeroSection className="border-b-0!">
      <style>{RISE}</style>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <PointsSceneLazy />
      </div>
      <div className="mx-auto flex min-h-[calc(max(100svh,40rem)+7rem)] w-full max-w-[1440px] flex-col items-center px-4 pt-[calc(65px+2.5rem)] sm:px-6 lg:min-h-[calc(min(100svh,60rem)+8rem)] lg:px-8 lg:pt-[calc(65px+3.5rem)]">
        <div data-points-copy="" className="flex max-w-full flex-col items-center text-center">
          <h1
            id="hero-title"
            style={{ fontSize: "clamp(52px, min(7.6vw, 13.5dvh), 136px)" }}
            className="type-hero text-ink"
          >
            <span className="pt-line">
              <span style={{ animationDelay: "60ms" }}>AI for every</span>
            </span>{" "}
            <span className="pt-line">
              <span style={{ animationDelay: "160ms" }}>way we move</span>
            </span>
          </h1>
          <p className="pt-up type-lead mt-5 max-w-[46ch] text-ink-2" style={{ animationDelay: "380ms" }}>
            At Texas State University, we turn data into evidence that helps agencies make the whole
            transportation system safer.
          </p>
          <div className="pt-up mt-7 flex flex-wrap justify-center gap-3" style={{ animationDelay: "480ms" }}>
            <Button href="/projects" size="lg" iconEnd={<ArrowRight size={20} weight="bold" aria-hidden="true" />}>
              Projects
            </Button>
            <Button href="/tools" size="lg" variant="secondary">
              Tools
            </Button>
          </div>
        </div>
      </div>
    </HeroSection>
  );
}
