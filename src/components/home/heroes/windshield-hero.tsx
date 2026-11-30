import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { getProjects } from "@/lib/data/projects";
import { HeroSection } from "./hero-frame";
import { WindshieldStage, type WindshieldStudies } from "./windshield-stage";

/** Lines rise out of a mask once. Transform only, so the words are in the HTML and visible without JS. */
const RISE = `
@keyframes ws-rise { from { transform: translateY(105%); } to { transform: none; } }
@keyframes ws-up { from { transform: translateY(16px); } to { transform: none; } }
.ws-line > span { display: inline-block; animation: ws-rise 900ms cubic-bezier(0.16,1,0.3,1) both; }
.ws-up { animation: ws-up 800ms cubic-bezier(0.16,1,0.3,1) both; }
@media (prefers-reduced-motion: reduce) { .ws-line > span, .ws-up { animation: none; } }
`;

/** Projects whose descriptions name the conditions the readout talks about. Matched by title, so a missing one just drops out. */
const STUDIES: Record<keyof WindshieldStudies, RegExp> = {
  visibility: /reduced visibility in inclement weather/i,
  curves: /horizontal curve safety/i,
  pedestrians: /pre-crash circumstances leading to pedestrian/i,
};

/**
 * Home hero, windshield. The hero is the view out of a car: a road at dusk in the rain, drawn in WebGL2,
 * framed by the windshield. The H1 sits on the glass above the horizon; the lead, the buttons and a small
 * set of condition switches (weather, light) sit on the dashboard below the glass's bottom edge. The
 * pointer wipes the rain off the glass. The cabin around the glass is the page color, so the dashboard
 * simply continues into the next section.
 */
export function WindshieldHero() {
  const projects = getProjects();
  const studies: WindshieldStudies = {};
  for (const [key, re] of Object.entries(STUDIES) as [keyof WindshieldStudies, RegExp][]) {
    const p = projects.find((x) => re.test(x.title));
    if (p) studies[key] = { slug: p.slug, title: p.title };
  }

  const title = (
    <>
      <style>{RISE}</style>
      <h1
        id="hero-title"
        style={{ fontSize: "clamp(56px, min(8.4vw, 13.5dvh), 136px)" }}
        className="type-hero text-ink"
      >
        <span className="ws-line inline-block overflow-hidden pb-[0.06em] align-top">
          <span style={{ animationDelay: "60ms" }}>AI for every</span>
        </span>{" "}
        <span className="ws-line inline-block overflow-hidden pb-[0.06em] align-top">
          <span style={{ animationDelay: "160ms" }}>way we move</span>
        </span>
      </h1>
    </>
  );

  const copy = (
    <div className="ws-up" style={{ animationDelay: "380ms" }}>
      <p className="type-lead max-w-[40ch] text-ink-2">
        At Texas State University, we turn data into evidence that helps agencies make the whole transportation
        system safer.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button href="/projects" size="lg" iconEnd={<ArrowRight size={20} weight="bold" aria-hidden="true" />}>
          Projects
        </Button>
        <Button href="/tools" size="lg" variant="secondary">
          Tools
        </Button>
      </div>
    </div>
  );

  return (
    <HeroSection className="border-b-0">
      <WindshieldStage title={title} copy={copy} studies={studies} />
    </HeroSection>
  );
}
