import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { HeroSection } from "./hero-frame";
import { WordmarkSceneLazy } from "./lazy";

/**
 * The headline fills the width. Phones set it in four lines, from sm up in two; the size follows the width
 * and the height of the screen, so the last line always sits in the first viewport. The space under the
 * last line holds its descenders and the hint. The lead and buttons rise in once (transform only).
 */
const CSS = `
.wm-title { font-size: max(52px, min(calc((100vw - 32px) / 2.95), calc((100svh - 360px) / 3.75))); }
@media (min-width: 640px) {
  .wm-title { font-size: max(72px, min(calc((100vw - 48px) / 4.8), calc((100svh - 300px) / 1.85))); }
}
@media (min-width: 1024px) {
  .wm-title { font-size: max(96px, min(calc((min(100vw, 1440px) - 64px) / 4.8), calc((100svh - 310px) / 1.85))); }
}
@keyframes wm-up { from { transform: translateY(14px); } to { transform: none; } }
.wm-up { animation: wm-up 800ms cubic-bezier(0.16,1,0.3,1) both; }
.wm-hint { opacity: 0; transition: opacity 600ms cubic-bezier(0.16,1,0.3,1) 1.2s; }
[data-wm-live] .wm-hint { opacity: 1; }
.wm-tap { display: none; }
@media (hover: none) { .wm-tap { display: inline; } .wm-click { display: none; } }
@media (prefers-reduced-motion: reduce) { .wm-up { animation: none; } .wm-hint { display: none; } }
`;

/**
 * Home hero, wordmark road. The headline is set as large as the screen allows and its letters are the road
 * network: traffic rides the tops of the letters on elevated decks, bridges the gaps between them, ramps down
 * at the margins and runs along the baseline of the last line, which carries on across the full width as a
 * road rule into the section below. A click or tap on the letters sets out a work zone (or, every other
 * time, an incident): the traffic behind it stops, queues, then merges past one vehicle at a time until it
 * clears. The canvas sits on top of the words but never takes pointer events, and finds the letters by
 * measuring the rendered text (`data-wm-title`).
 */
export function WordmarkHero() {
  return (
    <HeroSection className="border-b-0!">
      <style>{CSS}</style>
      <div className="mx-auto flex min-h-[max(min(100svh,62rem),38rem)] sm:min-h-0 lg:min-h-[max(min(100svh,54rem),40rem)] w-full max-w-[1440px] flex-col px-4 pt-[calc(65px+1.25rem)] sm:px-6 lg:px-8 lg:pt-[calc(65px+2.25rem)]">
        <h1
          id="hero-title"
          data-wm-title=""
          className="wm-title type-hero order-2 mt-auto pt-12 whitespace-nowrap text-ink sm:pt-16"
        >
          AI for
          <br className="sm:hidden" /> every
          <br /> way we
          <br className="sm:hidden" /> move
        </h1>
        <div className="order-1 flex flex-col gap-6 md:flex-row md:items-end md:justify-between md:gap-10">
          <p className="wm-up type-lead max-w-[44ch] text-ink-2" style={{ animationDelay: "120ms" }}>
            At Texas State University, we turn data into evidence that helps agencies make the whole transportation
            system safer.
          </p>
          <div className="wm-up flex shrink-0 flex-wrap gap-3" style={{ animationDelay: "220ms" }}>
            <Button href="/projects" size="lg" iconEnd={<ArrowRight size={20} weight="bold" aria-hidden="true" />}>
              Projects
            </Button>
            <Button href="/tools" size="lg" variant="secondary">
              Tools
            </Button>
          </div>
        </div>
        {/* Room for the descenders under the road rule, and the hint, which shows once the scene runs. */}
        <div className="order-3 flex h-[clamp(2.75rem,5.5vw,4.5rem)] items-center justify-end">
          <p aria-hidden="true" className="wm-hint meta">
            <span className="wm-click">Click the letters to set out a work zone</span>
            <span className="wm-tap">Tap the letters to set out a work zone</span>
          </p>
        </div>
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
        <WordmarkSceneLazy />
      </div>
    </HeroSection>
  );
}
