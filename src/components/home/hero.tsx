import { ArrowDown, ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { TextLink } from "@/components/ui/text-link";
import { getSponsors } from "@/lib/data/projects";
import { getResearchAreas } from "@/lib/research-areas";
import { HeroSequence } from "./hero-sequence";

/** Lines rise out of a mask. Transform only, so the text is in the HTML and visible without JS. */
const RISE = `
@keyframes hero-rise { from { transform: translateY(105%); } to { transform: none; } }
@keyframes hero-fade-up { from { transform: translateY(16px); } to { transform: none; } }
@keyframes hero-nudge { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(6px); } }
.hero-line > span { display: block; animation: hero-rise 900ms cubic-bezier(0.16,1,0.3,1) both; }
.hero-up { animation: hero-fade-up 800ms cubic-bezier(0.16,1,0.3,1) both; }
.hero-nudge { animation: hero-nudge 2.2s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .hero-line > span, .hero-up, .hero-nudge { animation: none; } }
`;

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

function andList(items: string[]) {
  if (items.length < 2) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** Chapter 1. The H1 is first in the HTML and needs no JavaScript. */
function Welcome() {
  return (
    <Container className="w-full">
      <div className="max-w-[64rem]">
        <h1
          id="hero-title"
          style={{ fontSize: "clamp(56px, min(9vw, 15dvh), 148px)" }}
          className="type-hero max-w-[9ch] text-ink sm:max-w-[12ch] md:max-w-none"
        >
          <span className="hero-line block overflow-hidden pb-[0.06em]">
            <span style={{ animationDelay: "60ms" }}>We study why</span>
          </span>
          <span className="hero-line block overflow-hidden pb-[0.06em]">
            <span style={{ animationDelay: "160ms" }}>crashes happen</span>
          </span>
        </h1>
        <p className="hero-up type-lead mt-5 max-w-[40ch] text-ink-2" style={{ animationDelay: "380ms" }}>
          We are a Texas State University lab that applies AI and statistics to crash data, mostly for
          transportation agencies.
        </p>
        <div className="hero-up mt-6 flex flex-wrap gap-3" style={{ animationDelay: "480ms" }}>
          <Button href="/projects" size="lg" iconEnd={<ArrowRight size={20} weight="bold" aria-hidden="true" />}>
            Projects
          </Button>
          <Button href="/tools" size="lg" variant="secondary">
            Tools
          </Button>
        </div>
      </div>
      <ArrowDown
        size={28}
        weight="bold"
        aria-hidden="true"
        className="hero-nudge absolute bottom-8 left-1/2 hidden text-ink-3 md:motion-safe:block"
      />
    </Container>
  );
}

function Study() {
  const areas = getResearchAreas().slice(0, 4).map((a) => lowerFirst(a.name));
  return (
    <Container className="w-full">
      <div className="max-w-[40rem]">
        <h2 className="type-h1 text-ink">What we study</h2>
        <p className="type-lead mt-5 max-w-[46ch] text-ink-2">
          We work on {andList(areas)}.
        </p>
        <TextLink href="/research" className="mt-6 inline-flex text-body">
          Explore the research
        </TextLink>
      </div>
    </Container>
  );
}

function Partners() {
  const sponsors = getSponsors()
    .filter((s) => s.key !== "other")
    .slice(0, 6);
  return (
    <Container className="w-full">
      <div className="max-w-[40rem]">
        <h2 className="type-h1 text-ink">Who we work with</h2>
        <p className="type-lead mt-5 max-w-[40ch] text-ink-2">
          Transportation agencies and national programs fund our projects.
        </p>
        <ul className="mt-6 flex flex-wrap gap-2">
          {sponsors.map((s) => (
            <li
              key={s.key}
              className="rounded border-2 border-line-strong px-3.5 py-2 text-[15px] font-semibold leading-none text-ink"
            >
              {s.name}
            </li>
          ))}
        </ul>
      </div>
    </Container>
  );
}

function Invite() {
  return (
    <Container className="w-full">
      <div className="max-w-[40rem]">
        <h2 className="type-h1 text-ink">Start with the projects</h2>
        <p className="type-lead mt-5 max-w-[40ch] text-ink-2">
          See what is on the road now, and open the tools that came out of the work.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button href="/projects" size="lg" iconEnd={<ArrowRight size={20} weight="bold" aria-hidden="true" />}>
            See the projects
          </Button>
          <Button href="/team" size="lg" variant="secondary">
            Meet the team
          </Button>
        </div>
      </div>
    </Container>
  );
}

/**
 * Home hero: a scroll story down Interstate 35. The camera glides along the highway under four guide-sign
 * gantries while four short chapters of text take turns on the left. See HeroSequence for how it is wired.
 */
export function Hero() {
  return (
    <div className="-mt-[65px]">
      <style>{RISE}</style>
      <HeroSequence chapters={[<Welcome key="welcome" />, <Study key="study" />, <Partners key="partners" />, <Invite key="invite" />]} />
    </div>
  );
}
