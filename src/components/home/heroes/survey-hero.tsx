import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { HeroSection } from "./hero-frame";
import { SurveySceneLazy } from "./lazy";

/** The words rise out of a mask once. Transform only, so they are in the HTML and visible without JS. */
const RISE = `
@keyframes sv-rise { from { transform: translateY(105%); } to { transform: none; } }
@keyframes sv-up { from { transform: translateY(16px); } to { transform: none; } }
.sv-line { display: block; overflow: hidden; padding-bottom: 0.06em; }
.sv-line > span { display: block; animation: sv-rise 900ms cubic-bezier(0.16,1,0.3,1) both; }
.sv-up { animation: sv-up 800ms cubic-bezier(0.16,1,0.3,1) both; }
@media (prefers-reduced-motion: reduce) { .sv-line > span, .sv-up { animation: none; } }
`;

/**
 * Home hero, survey pass. A low view up a Texas frontage road at blue hour, under an interchange, drawn
 * as a halftone dot screen in the page's ink. Every few seconds a scan plane sweeps through the photo's
 * depth from near to far, its band drawn as iso-depth contour lines with a paint front. The title sits
 * large over the empty sky; the lead and buttons follow under it.
 *
 * The hero is a little taller than the screen. As it scrolls away the last sweep runs out to the far
 * depths, the halftone drops out, and only the contour lines remain, thinning into the page before the
 * next section. Depth readouts are estimates from the image's own depth map (the image is generated).
 */
export function SurveyHero() {
  return (
    <HeroSection className="border-transparent!">
      <style>{RISE}</style>
      <div className="relative mx-auto flex min-h-[calc(max(100svh,40rem)+9rem)] w-full max-w-[1440px] flex-col px-4 pt-[calc(65px+2rem)] sm:px-6 lg:min-h-[calc(max(100svh,44rem)+11rem)] lg:px-8 lg:pt-[calc(65px+2.5rem)]">
        <div data-survey-copy="" className="max-w-full">
          <h1
            id="hero-title"
            style={{ fontSize: "clamp(56px, min(10.4vw, 15.5dvh), 172px)" }}
            className="type-hero text-ink"
          >
            <span className="sv-line">
              <span style={{ animationDelay: "60ms" }}>AI for every</span>
            </span>
            <span className="sv-line">
              <span style={{ animationDelay: "160ms" }}>way we move</span>
            </span>
          </h1>
          <div className="mt-5 flex flex-col gap-7 lg:mt-6 lg:flex-row lg:items-end lg:gap-10">
            <p className="sv-up type-lead max-w-[38ch] text-ink-2" style={{ animationDelay: "380ms" }}>
              At Texas State University, we turn data into evidence that helps agencies make the whole
              transportation system safer.
            </p>
            <div className="sv-up flex shrink-0 flex-wrap gap-3" style={{ animationDelay: "480ms" }}>
              <Button href="/projects" size="lg" iconEnd={<ArrowRight size={20} weight="bold" aria-hidden="true" />}>
                Projects
              </Button>
              <Button href="/tools" size="lg" variant="secondary">
                Tools
              </Button>
            </div>
          </div>
        </div>
        {/* What the numbers on the photo are, at the bottom of the first screen. */}
        <p
          data-survey-note=""
          className="sv-up meta absolute right-4 bottom-[calc(9rem+1.25rem)] left-4 text-right sm:right-6 sm:left-auto lg:right-8 lg:bottom-[calc(11rem+1.5rem)]"
          style={{ animationDelay: "560ms" }}
        >
          <span className="rounded-[2px] bg-bg px-1.5 py-0.5 [box-decoration-break:clone]">
            Generated image. Distances in ft, estimated from its depth map.
          </span>
        </p>
      </div>
      <SurveySceneLazy />
    </HeroSection>
  );
}
