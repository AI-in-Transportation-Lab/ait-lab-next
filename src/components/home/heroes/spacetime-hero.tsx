import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { HeroSection } from "./hero-frame";
import { SpacetimeSceneLazy } from "./lazy";

/** The words rise out of a mask once. Transform only, so they are in the HTML and visible without JS. */
const RISE = `
@keyframes st-rise { from { transform: translateY(105%); } to { transform: none; } }
@keyframes st-up { from { transform: translateY(16px); } to { transform: none; } }
.st-line { display: block; overflow: hidden; padding-bottom: 0.06em; }
.st-line > span { display: inline-block; animation: st-rise 900ms cubic-bezier(0.16,1,0.3,1) both; }
.st-up { animation: st-up 800ms cubic-bezier(0.16,1,0.3,1) both; }
@media (prefers-reduced-motion: reduce) { .st-line > span, .st-up { animation: none; } }
`;

/**
 * Home hero, space-time diagram. The whole hero is the chart traffic engineers use to read a freeway: time
 * runs left to right, position along the road bottom to top, and every car is one thin line, written live
 * at the right edge by a simulation (the Intelligent Driver Model). Stop-and-go waves form on their own and
 * show as yellow bands running back upstream; a click starts one. The title sits in the chart's top left
 * margin, where the oldest history has already faded, and the lines go quiet around the words.
 *
 * Below position zero the road's approach runs on through the run-out at the foot of the hero: there every
 * car holds one speed, so the lines straighten into calm parallel strokes that thin out into the page
 * before the next section's heading. The run-out's top edge (`data-spacetime-runout`) is position zero.
 */
export function SpacetimeHero() {
  return (
    <HeroSection className="border-transparent!">
      <style>{RISE}</style>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <SpacetimeSceneLazy />
      </div>
      <div className="mx-auto flex min-h-[calc(max(100svh,40rem)+6rem)] w-full max-w-[1440px] flex-col px-4 pt-[calc(65px+2.5rem)] sm:px-6 lg:min-h-[calc(max(100svh,44rem)+9rem)] lg:px-8 lg:pt-[calc(65px+3.5rem)]">
        <div data-spacetime-copy="" className="max-w-[44rem] self-start">
          <h1 id="hero-title" style={{ fontSize: "clamp(56px, min(8.6vw, 13.5dvh), 156px)" }} className="type-hero text-ink">
            <span className="st-line">
              <span data-keep="" style={{ animationDelay: "60ms" }}>AI for every</span>
            </span>
            <span className="st-line">
              <span data-keep="" style={{ animationDelay: "160ms" }}>way we move</span>
            </span>
          </h1>
          <p data-keep="" className="st-up type-lead mt-5 max-w-[38ch] text-ink-2" style={{ animationDelay: "380ms" }}>
            At Texas State University, we turn data into evidence that helps agencies make the whole
            transportation system safer.
          </p>
          <div data-keep="" className="st-up mt-7 flex w-fit flex-wrap gap-3" style={{ animationDelay: "480ms" }}>
            <Button href="/projects" size="lg" iconEnd={<ArrowRight size={20} weight="bold" aria-hidden="true" />}>
              Projects
            </Button>
            <Button href="/tools" size="lg" variant="secondary">
              Tools
            </Button>
          </div>
          <p data-keep="" className="st-up meta mt-6 max-w-[44ch] leading-5" style={{ animationDelay: "560ms" }}>
            Simulated freeway traffic, one line per car. Yellow is slow traffic. Click the chart to slow
            traffic at that point.
          </p>
        </div>
        <div data-spacetime-runout="" className="mt-auto h-32 shrink-0 lg:h-44" />
      </div>
    </HeroSection>
  );
}
