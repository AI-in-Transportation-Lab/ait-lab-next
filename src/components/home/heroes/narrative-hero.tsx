import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { TextLink } from "@/components/ui/text-link";
import { getResearchAreas } from "@/lib/research-areas";
import { HeroSection } from "./hero-frame";
import NarrativeScene from "./narrative-scene";

/*
 * The headline types itself key by key, strikes out "car" and goes on. CSS only, so it runs without JS and
 * the words are in the server HTML. The struck word is drawn from a `data-c` attribute by a pseudo-element:
 * it is not part of the heading's text, and the heading's accessible name is the plain line.
 * Timing (ms): "AI for every car" from 150, the strike at ~1150, "way we move" from ~1600.
 */
const STEP = 45;
const LINE1 = "AI for every ";
const STRUCK = "car";
const LINE2 = "way we move";
const T1 = 150;
const T_STRIKE = T1 + (LINE1.length + STRUCK.length) * STEP + 260;
const T2 = T_STRIKE + 260 + 220;

const CSS = `
.nr-k { position: relative; animation: nr-show 1ms linear both; animation-delay: var(--d); }
.nr-k::after { content: ""; position: absolute; left: calc(100% + 0.05em); top: 0.12em; width: 0.06em; height: 0.74em; background: var(--paint); opacity: 0; animation: nr-on ${STEP}ms steps(1, end); animation-delay: var(--d); }
.nr-k[data-last]::after { animation: nr-last 2600ms steps(1, end) forwards; animation-delay: var(--d); }
.nr-ghost::before { content: attr(data-c); }
.nr-struck { position: relative; color: var(--ink-3); }
.nr-struck::after { content: ""; position: absolute; left: -0.04em; right: -0.04em; top: 0.68em; height: 0.075em; background: var(--paint-ink); transform-origin: left; animation: nr-strike 260ms cubic-bezier(0.16,1,0.3,1) both; animation-delay: ${T_STRIKE}ms; }
.nr-h1 { font-size: clamp(46px, min(16vw, 12.5dvh), 136px); }
@media (min-width: 1024px) { .nr-h1 { font-size: clamp(46px, min(8.4vw, 12.5dvh), 136px); } }
.nr-rise { animation: nr-rise 800ms cubic-bezier(0.16,1,0.3,1) both; }
@keyframes nr-show { from { visibility: hidden; } to { visibility: visible; } }
@keyframes nr-on { from { opacity: 1; } to { opacity: 1; } }
@keyframes nr-last { 0% { opacity: 1; } 20% { opacity: 0; } 40% { opacity: 1; } 60% { opacity: 0; } 80% { opacity: 1; } 100% { opacity: 0; } }
@keyframes nr-strike { from { transform: scaleX(0); } to { transform: none; } }
@keyframes nr-rise { from { transform: translateY(16px); } to { transform: none; } }
@media (prefers-reduced-motion: reduce) { .nr-k, .nr-k::after, .nr-struck::after, .nr-rise { animation: none; } }
`;

function keys(text: string, from: number, last?: boolean) {
  return Array.from(text, (ch, k) => (
    <span
      key={k}
      className="nr-k"
      data-last={last && k === text.length - 1 ? "" : undefined}
      style={{ ["--d" as string]: `${from + k * STEP}ms` }}
    >
      {ch}
    </span>
  ));
}

/**
 * Home hero, crash narrative. The page is a crash report form: the headline is typed at the top, and below it
 * a sample police narrative types itself into a ruled field while a text model tags what it reads and fills
 * the structured fields. The form does not end at the hero's edge: its ruled lines and side rules carry on
 * and fade into the page, under the top of the next section.
 */
export function NarrativeHero() {
  const area = getResearchAreas().find((a) => a.slug === "text-mining-ai");
  const ghostFrom = T1 + LINE1.length * STEP;
  return (
    <HeroSection className="border-b-0! -mb-14 md:-mb-24">
      <style>{CSS}</style>
      <div className="mx-auto w-full max-w-[1440px] px-4 pt-[calc(65px+2rem)] sm:px-6 sm:pt-[calc(65px+3rem)] lg:px-8 lg:pt-[calc(65px+2.5rem)]">
        <div className="grid gap-x-8 gap-y-5 lg:grid-cols-12 lg:items-end">
          <h1
            id="hero-title"
            aria-label="AI for every way we move"
            className="nr-h1 type-hero text-ink lg:col-span-8"
          >
            <span className="block whitespace-nowrap">
              {keys(LINE1, T1)}
              <span className="nr-struck" aria-hidden="true">
                {Array.from(STRUCK, (c, k) => (
                  <span
                    key={k}
                    className="nr-k nr-ghost"
                    data-c={c}
                    style={{ ["--d" as string]: `${ghostFrom + k * STEP}ms` }}
                  />
                ))}
              </span>
            </span>
            <span className="block">{keys(LINE2, T2, true)}</span>
          </h1>
          <div className="lg:col-span-4 lg:pb-2">
            <p
              className="nr-rise type-lead max-w-[38ch] text-ink-2"
              style={{ animationDelay: "320ms" }}
            >
              At Texas State University, we turn data into evidence that helps
              agencies make the whole transportation system safer.
            </p>
            <div
              className="nr-rise mt-6 flex flex-wrap gap-3"
              style={{ animationDelay: "420ms" }}
            >
              <Button
                href="/projects"
                size="lg"
                iconEnd={
                  <ArrowRight size={20} weight="bold" aria-hidden="true" />
                }
              >
                Projects
              </Button>
              <Button href="/tools" size="lg" variant="secondary">
                Tools
              </Button>
            </div>
          </div>
        </div>

        {/* The report form. Side rules run on past the footer and fade out into the next section. */}
        <div
          className="nr-rise relative mt-9 lg:mt-12"
          style={{ animationDelay: "560ms" }}
        >
          <div className="rounded-t border-x border-t border-line">
            <NarrativeScene
              footer={
                <p className="text-small text-ink-3">
                  Sample narratives, written for this page. Our work on real
                  crash narratives is under{" "}
                  <TextLink
                    href={`/research#${area?.slug ?? "text-mining-ai"}`}
                    className="text-ink-2"
                  >
                    {area ? "machine learning and text mining" : "our research"}
                  </TextLink>
                  .
                </p>
              }
            />
          </div>
          <div
            aria-hidden="true"
            className="nr-ruled h-36 border-x border-t border-line font-mono text-[clamp(0.95rem,0.7rem+0.66vw,1.375rem)] leading-[1.75] [mask-image:linear-gradient(to_bottom,black,transparent)] md:h-48"
          />
        </div>
      </div>
    </HeroSection>
  );
}
