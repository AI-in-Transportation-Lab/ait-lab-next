import { HeroCopy, HeroSection } from "./hero-frame";
import { PointsSceneLazy } from "./lazy";

/**
 * Home hero, point field: a stack interchange drawn in points, the way a LiDAR scan of a corridor looks.
 * The points fall into place on load; the pointer pushes them aside and relights them, and a click sends a
 * ripple through the field. The canvas covers the whole hero and keeps itself clear of the words, which it
 * finds through `data-points-copy`.
 */
export function PointsHero() {
  return (
    <HeroSection>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <PointsSceneLazy />
      </div>
      <div className="mx-auto flex min-h-[min(100svh,60rem)] w-full max-w-[1440px] items-start px-4 pt-[calc(65px+2.5rem)] pb-16 sm:px-6 lg:items-center lg:px-8 lg:pt-[65px]">
        <div data-points-copy="" className="lg:max-w-[min(40rem,40%)]">
          <HeroCopy />
        </div>
      </div>
    </HeroSection>
  );
}
