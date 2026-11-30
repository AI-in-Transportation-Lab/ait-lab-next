import { getResearchAreas } from "@/lib/research-areas";
import { HeroCopy, HeroSection } from "./hero-frame";
import { DitherSceneLazy } from "./lazy";
import type { DitherPin } from "./dither-scene";

/**
 * Specimen labels, pinned to spots in `public/images/hero/dither-intersection.webp`. `u` and `v` are image
 * coordinates (0 to 1 across the 1600 by 900 frame), so a pin stays on its spot however the image is cropped.
 * `dx` and `dy` (CSS px) put the tag at the end of its leader line. Each pin links to a research area whose
 * projects study what is at that spot (a project named in the comment).
 */
const PINS: Omit<DitherPin, "area">[] = [
  // Development of Pedestrian Intersection Crash Modification Factors.
  { spot: "crosswalk", slug: "vulnerable-road-users", u: 0.629, v: 0.585, dx: -28, dy: 96 },
  // Predicting Field Performance of Pavement Markings Statewide in Texas.
  { spot: "stop bar", slug: "pavement-markings", u: 0.583, v: 0.6, dx: -40, dy: -110 },
  // Leveraging Existing Traffic Signal Assets to Obtain Quality Traffic Counts.
  { spot: "signal detection", slug: "traffic-data", u: 0.759, v: 0.34, dx: -64, dy: -64 },
  // Determination of Encroachment Conditions in Work Zones.
  { spot: "work zone", slug: "roadway-design", u: 0.784, v: 0.175, dx: 64, dy: -10 },
  // Crash Modification Factor for Corner Radius, Right-Turn Speed, and Pedestrian Crashes.
  { spot: "corner radius", slug: "crash-prediction", u: 0.835, v: 0.69, dx: 72, dy: 58 },
  // Vehicle Operating Speed on Urban Arterial Roadways.
  { spot: "operating speed", slug: "speed-management", u: 0.93, v: 0.44, dx: -36, dy: 120 },
];

/** Short area names, as in the jump row on /research. */
const SHORT: Record<string, string> = {
  "crash-prediction": "Crash prediction",
  "vulnerable-road-users": "Pedestrians and bicyclists",
  "speed-management": "Speed management",
  "roadway-design": "Roadway design",
  "pavement-markings": "Pavement markings",
  "traffic-data": "Traffic data",
};

/**
 * Home hero, dithered intersection. An aerial photo of a signalized intersection is drawn live as a
 * two-tone ordered dither in the page's ink and background. Around the pointer the grain resolves to finer
 * detail and the pointer leaves a fading wake of grain; with no pointer a slow band sweeps across and
 * resolves what it passes. Small specimen labels pin research areas to the spots they study.
 * The words sit left (on top on phones) in server HTML; the image dissolves into grain before it reaches them.
 */
export function DitherHero() {
  const areas = new Map(getResearchAreas().map((a) => [a.slug, a.name]));
  const pins: DitherPin[] = PINS.filter((p) => areas.has(p.slug)).map((p) => ({
    ...p,
    area: SHORT[p.slug] ?? areas.get(p.slug) ?? p.slug,
  }));
  return (
    <HeroSection>
      <div className="mx-auto flex min-h-[min(100svh,60rem)] w-full max-w-[1440px] flex-col px-4 pt-[calc(65px+2.5rem)] pb-[max(18rem,46svh)] sm:px-6 sm:pt-[calc(65px+4rem)] lg:flex-row lg:items-center lg:px-8 lg:pt-[65px] lg:pb-16">
        <div data-hero-copy className="lg:max-w-[min(40rem,40%)]">
          <HeroCopy />
        </div>
      </div>
      <DitherSceneLazy pins={pins} />
    </HeroSection>
  );
}
