import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { getResearchAreas } from "@/lib/research-areas";
import { HeroSection } from "./hero-frame";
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

/** The words rise out of a mask once. Transform only, so they are in the HTML and visible without JS. */
const RISE = `
@keyframes dx-rise { from { transform: translateY(105%); } to { transform: none; } }
@keyframes dx-up { from { transform: translateY(16px); } to { transform: none; } }
.dx-line > span { display: block; animation: dx-rise 900ms cubic-bezier(0.16,1,0.3,1) both; }
.dx-up { animation: dx-up 800ms cubic-bezier(0.16,1,0.3,1) both; }
@media (prefers-reduced-motion: reduce) { .dx-line > span, .dx-up { animation: none; } }
`;

/**
 * Home hero, dithered intersection, set like a poster. An aerial plan of a signalized intersection spans
 * the hero, drawn live as a two-tone ordered dither in the page's ink and background, and the title is set
 * large in the bottom left corner, with the grain cleared around every line of the words. The plan
 * dissolves toward the bottom, all but the south approach, whose lane lines run on down past the words and
 * thin out to nothing at the hero's edge, leading into the next section. Around the pointer the grain
 * resolves and the pointer leaves a fading wake; with no pointer a slow band sweeps across. Specimen labels
 * pin research areas to the spots they study.
 */
export function DitherHero() {
  const areas = new Map(getResearchAreas().map((a) => [a.slug, a.name]));
  const pins: DitherPin[] = PINS.filter((p) => areas.has(p.slug)).map((p) => ({
    ...p,
    area: SHORT[p.slug] ?? areas.get(p.slug) ?? p.slug,
  }));
  return (
    // No bottom rule: the grain dissolves into the page instead.
    <HeroSection className="border-transparent!">
      <style>{RISE}</style>
      <div className="mx-auto flex min-h-svh w-full max-w-[1440px] flex-col justify-end px-4 pt-[calc(65px+17rem)] pb-14 sm:px-6 sm:pt-[calc(65px+22rem)] lg:px-8 lg:pt-[calc(65px+12rem)] lg:pb-16">
        <div data-hero-copy className="max-w-[46rem] lg:max-w-[60rem]">
          <h1 id="hero-title" style={{ fontSize: "clamp(56px, min(9.4vw, 14.5dvh), 168px)" }} className="type-hero text-ink">
            <span className="dx-line block overflow-hidden pb-[0.06em]">
              <span style={{ animationDelay: "60ms" }}>AI for every</span>
            </span>
            <span className="dx-line block overflow-hidden pb-[0.06em]">
              <span style={{ animationDelay: "160ms" }}>way we move</span>
            </span>
          </h1>
          <div className="mt-5">
            <p className="dx-up type-lead max-w-[38ch] text-ink-2" style={{ animationDelay: "380ms" }}>
              At Texas State University, we turn data into evidence that helps agencies make the whole
              transportation system safer.
            </p>
            <div className="dx-up mt-7 flex flex-wrap gap-3" style={{ animationDelay: "480ms" }}>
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
      <DitherSceneLazy pins={pins} />
    </HeroSection>
  );
}
