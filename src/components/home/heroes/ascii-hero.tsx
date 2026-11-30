import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { HeroSection } from "./hero-frame";
import { AsciiSceneLazy } from "./lazy";

/** The words rise out of a mask once. Transform only, so they are in the HTML and visible without JS. */
const RISE = `
@keyframes ax-rise { from { transform: translateY(105%); } to { transform: none; } }
@keyframes ax-up { from { transform: translateY(16px); } to { transform: none; } }
.ax-line > span { display: block; animation: ax-rise 900ms cubic-bezier(0.16,1,0.3,1) both; }
.ax-up { animation: ax-up 800ms cubic-bezier(0.16,1,0.3,1) both; }
@media (prefers-reduced-motion: reduce) { .ax-line > span, .ax-up { animation: none; } }
`;

/**
 * Home hero, ASCII camera. A traffic camera's view of a six-lane highway at night fills the hero, drawn
 * live in Overpass Mono characters: edges pick their glyph by direction, so lane lines, barriers, the
 * gantry and the overpass read as - / | \ _, and only vehicle lights take the accent. The pointer is a
 * square lens: under it the characters halve in size and the model layer appears, detection brackets
 * with each vehicle's track id and speed from the simulation. Scrolling away slows the feed to a freeze
 * frame, a click pauses it. The words sit in the open sky above the far road with the characters thinned
 * around them, and toward the bottom the characters drop out at random until none are left.
 */
export function AsciiHero() {
  return (
    // No bottom rule: the characters thin out into the page instead.
    <HeroSection className="border-transparent!">
      <style>{RISE}</style>
      <div className="mx-auto flex min-h-[calc(100svh+13rem)] lg:min-h-[calc(100svh+7rem)] w-full max-w-[1440px] flex-col px-4 pt-[calc(65px+2.5rem)] pb-16 sm:px-6 lg:px-8 lg:pt-[calc(65px+3.5rem)]">
        <div data-hero-copy className="max-w-[46rem] lg:max-w-[52rem]">
          <h1 id="hero-title" style={{ fontSize: "clamp(56px, min(8.6vw, 15dvh), 156px)" }} className="type-hero text-ink">
            <span className="ax-line block overflow-hidden pb-[0.06em]">
              <span style={{ animationDelay: "60ms" }}>AI for every</span>
            </span>
            <span className="ax-line block overflow-hidden pb-[0.06em]">
              <span style={{ animationDelay: "160ms" }}>way we move</span>
            </span>
          </h1>
          <p className="ax-up type-lead mt-5 max-w-[38ch] text-ink-2" style={{ animationDelay: "380ms" }}>
            At Texas State University, we turn data into evidence that helps agencies make the whole
            transportation system safer.
          </p>
          <div className="ax-up mt-7 flex flex-wrap gap-3" style={{ animationDelay: "480ms" }}>
            <Button href="/projects" size="lg" iconEnd={<ArrowRight size={20} weight="bold" aria-hidden="true" />}>
              Projects
            </Button>
            <Button href="/tools" size="lg" variant="secondary">
              Tools
            </Button>
          </div>
        </div>
      </div>
      <AsciiSceneLazy />
    </HeroSection>
  );
}
