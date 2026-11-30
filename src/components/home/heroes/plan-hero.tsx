import { getResearchAreas } from "@/lib/research-areas";
import { THRUSTS } from "../thrusts";
import { HeroCopy, HeroSection } from "./hero-frame";
import { PlanSceneLazy } from "./lazy";
import { F } from "./plan-world";
import type { PlanPin } from "./plan-scene";

/**
 * Hotspots: a feature on the drawing and the research area whose projects study it. Phones show three.
 */
const PINS: (Omit<PlanPin, "area"> & { short: string })[] = [
  { feature: F.curve, slug: "roadway-design", spot: "Horizontal curve", short: "Roadway design", phone: true },
  { feature: F.speed, slug: "speed-management", spot: "Speed limit sign", short: "Speed management", phone: false },
  { feature: F.rail, slug: "rail-crossings", spot: "Rail crossing", short: "Rail crossings", phone: true },
  { feature: F.crosswalk, slug: "vulnerable-road-users", spot: "Crosswalk", short: "Pedestrians and bicyclists", phone: true },
  { feature: F.loops, slug: "traffic-data", spot: "Loop detectors", short: "Traffic counts", phone: false },
];

/** Without JavaScript there is no scene to scroll through, so the section drops back to one screen. */
const NO_JS = "#hero-sequence{height:auto!important}";

/**
 * Home hero, plan to perspective. The page opens on a roadway plan sheet (a four-lane corridor with a sign
 * bridge, a signalized intersection, a rail crossing and a horizontal curve) that draws itself in, with the
 * words set over its quiet left side. Scrolling tilts the sheet into perspective: signals, gates and signs
 * stand up and tags pin research areas to them. Then the view climbs back to flat, turned a quarter, so the
 * road crosses the bottom of the screen with its four lanes labelled with the four research thrusts that
 * the next section opens with.
 *
 * The section is tall while motion is allowed (a sticky stage, plain native scrolling, nothing captured);
 * under reduced motion it is one screen with a still plan and fixed tags.
 */
export function PlanHero() {
  const areas = new Set(getResearchAreas().map((a) => a.slug));
  const pins: PlanPin[] = PINS.filter((p) => areas.has(p.slug)).map(({ short, ...p }) => ({ ...p, area: short }));
  const lanes = THRUSTS.slice(0, 4).map((t) => ({ key: t.key, title: t.title }));
  return (
    <HeroSection className="overflow-clip! border-b-0! motion-safe:h-[175svh] sm:motion-safe:h-[205svh] lg:motion-safe:h-[230svh]">
      <noscript>
        <style>{NO_JS}</style>
      </noscript>
      <div
        data-plan-stage=""
        className="overflow-hidden motion-safe:sticky motion-safe:top-0 motion-safe:h-svh motion-reduce:absolute motion-reduce:inset-0"
      >
        <PlanSceneLazy pins={pins} lanes={lanes} />
      </div>
      <div className="pointer-events-none relative z-10 mx-auto flex min-h-[min(100svh,60rem)] w-full max-w-[1440px] items-start px-4 pt-[calc(65px+2.5rem)] pb-16 sm:px-6 sm:pt-[calc(65px+4rem)] lg:items-center lg:px-8 lg:pt-[65px] motion-safe:-mt-[100svh] motion-safe:h-svh motion-safe:min-h-0">
        <div data-plan-copy="" className="pointer-events-auto relative isolate lg:max-w-[min(40rem,46%)]">
          {/* Keeps the drawing's linework quiet behind the words: page colour, soft edges. */}
          <div
            aria-hidden="true"
            className="absolute -inset-x-12 -inset-y-14 -z-10 bg-bg/90 [mask-image:radial-gradient(closest-side,black_62%,transparent)] lg:bg-bg/80 lg:[mask-image:radial-gradient(closest-side,black_55%,transparent)]"
          />
          <HeroCopy />
        </div>
      </div>
    </HeroSection>
  );
}
