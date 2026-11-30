import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { getResearchAreas } from "@/lib/research-areas";
import { HeroSection } from "./hero-frame";
import { TerrainSceneLazy } from "./lazy";
import type { TerrainPin } from "./terrain-scene";

/**
 * One label per hotspot, naming the kind of place where the surface rises and linking to the research
 * area that studies that kind of place. The places are procedural; the areas are the lab's own.
 */
const PINS: Omit<TerrainPin, "area">[] = [
  { key: "intersection", spot: "signalized intersection", slug: "crash-prediction" },
  { key: "crossing", spot: "pedestrian crossing", slug: "vulnerable-road-users" },
  { key: "skew", spot: "skewed intersection", slug: "roadway-design" },
  { key: "interchange", spot: "freeway interchange", slug: "traffic-data" },
  { key: "curve", spot: "horizontal curve", slug: "speed-management" },
  { key: "rail", spot: "rail crossing", slug: "rail-crossings" },
];

/** Short area names, as in the jump row on /research. */
const SHORT: Record<string, string> = {
  "crash-prediction": "Crash prediction",
  "vulnerable-road-users": "Pedestrians and bicyclists",
  "speed-management": "Speed management",
  "roadway-design": "Roadway design",
  "traffic-data": "Traffic data",
  "rail-crossings": "Rail crossings",
};

/** The words rise out of a mask once. Transform only, so they are in the HTML and visible without JS. */
const RISE = `
@keyframes tr-rise { from { transform: translateY(105%); } to { transform: none; } }
@keyframes tr-up { from { transform: translateY(16px); } to { transform: none; } }
.tr-line > span { display: block; animation: tr-rise 900ms cubic-bezier(0.16,1,0.3,1) both; }
.tr-up { animation: tr-up 800ms cubic-bezier(0.16,1,0.3,1) both; }
@media (prefers-reduced-motion: reduce) { .tr-line > span, .tr-up { animation: none; } }
`;

/**
 * Home hero, risk terrain. A road network seen from above (a city grid that thins out into farm roads, a
 * freeway with interchanges, rural highways, a railway and a river) is drawn in ink. A surface drawn only
 * as contour lines is flat everywhere except at six hotspots, each a small target of yellow rings at a
 * kind of place where crash risk concentrates: an illustration, labelled as one. The title sits large across the bottom of the first screen, with the lead and
 * buttons beside its last line on wide screens.
 *
 * The hero runs on for part of a screen below the words. Through that run-out the terrain holds still
 * (sticky) while the words scroll away: the camera leans back from plan view so the hotspots rise as
 * spikes, then settles back to plan as the rings thin out and the map dissolves into the page, before the
 * next section's heading arrives.
 */
export function TerrainHero() {
  const areas = new Map(getResearchAreas().map((a) => [a.slug, a.name]));
  const pins: TerrainPin[] = PINS.filter((p) => areas.has(p.slug)).map((p) => ({
    ...p,
    area: SHORT[p.slug] ?? areas.get(p.slug) ?? p.slug,
  }));
  return (
    // No bottom rule, and overflow clip instead of hidden, so the stage inside can be sticky.
    <HeroSection className="overflow-clip! border-transparent!">
      <style>{RISE}</style>
      <div className="mx-auto flex min-h-svh w-full max-w-[1440px] flex-col justify-end px-4 pt-[calc(65px+14rem)] pb-12 sm:px-6 sm:pt-[calc(65px+18rem)] lg:px-8 lg:pb-16">
        <div data-terrain-copy="" className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
          <h1 id="hero-title" style={{ fontSize: "clamp(56px, min(10vw, 16dvh), 172px)" }} className="type-hero shrink-0 text-ink">
            <span className="tr-line block overflow-hidden pb-[0.06em]">
              <span style={{ animationDelay: "60ms" }}>AI for every</span>
            </span>
            <span className="tr-line block overflow-hidden pb-[0.06em]">
              <span style={{ animationDelay: "160ms" }}>way we move</span>
            </span>
          </h1>
          <div className="lg:max-w-[25rem] lg:pb-[0.9rem]">
            <p className="tr-up type-lead max-w-[38ch] text-ink-2" style={{ animationDelay: "380ms" }}>
              At Texas State University, we turn data into evidence that helps agencies make the whole
              transportation system safer.
            </p>
            <div className="tr-up mt-7 flex flex-wrap gap-3" style={{ animationDelay: "480ms" }}>
              <Button href="/projects" size="lg" iconEnd={<ArrowRight size={20} weight="bold" aria-hidden="true" />}>
                Projects
              </Button>
              <Button href="/tools" size="lg" variant="secondary">
                Tools
              </Button>
            </div>
          </div>
        </div>
      </div>
      {/* The run-out: the terrain holds here while the words leave, then settles into the page. */}
      <div aria-hidden="true" className="h-0 motion-safe:h-[38svh] lg:motion-safe:h-[46svh]" />
      <TerrainSceneLazy pins={pins} />
    </HeroSection>
  );
}
