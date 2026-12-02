import { ArrowDown, ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { TextLink } from "@/components/ui/text-link";
import { getSponsors } from "@/lib/data/projects";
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

/** Chapter 1. The H1 is first in the HTML and needs no JavaScript. */
function Welcome() {
  return (
    <Container className="w-full">
      <div className="max-w-[64rem]">
        <h1
          id="hero-title"
          style={{ fontSize: "clamp(52px, min(7.6vw, 14dvh), 136px)" }}
          className="type-hero text-ink"
        >
          <span className="hero-line block overflow-hidden pb-[0.06em]">
            <span style={{ animationDelay: "60ms" }}>AI for every</span>
          </span>
          <span className="hero-line block overflow-hidden pb-[0.06em]">
            <span style={{ animationDelay: "160ms" }}>way we move</span>
          </span>
        </h1>
        <p className="hero-up type-lead mt-5 max-w-[40ch] text-ink-2" style={{ animationDelay: "380ms" }}>
          At Texas State University, we turn data into evidence that helps agencies make the whole transportation
          system safer.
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
  return (
    <Container className="w-full">
      <div className="max-w-[44rem]">
        <h2 className="type-h1 text-ink">The whole system, not just the crash</h2>
        <p className="type-lead mt-5 max-w-[42ch] text-ink-2">
          Safety lives in every part of transportation: how people walk and bike, how networks are designed, where
          rail meets the road, how vehicles are changing. Our research follows it there.
        </p>
        <TextLink href="/research" className="mt-6 inline-flex text-body">
          Explore the research
        </TextLink>
      </div>
    </Container>
  );
}

function Partners() {
  // The three largest sponsors by number of funded projects, from the data (today TxDOT, FHWA and NCHRP).
  const [first, second, third] = getSponsors()
    .filter((s) => s.key !== "other")
    .slice(0, 3)
    .map((s) => s.name);
  return (
    <Container className="w-full">
      <div className="max-w-[40rem]">
        <h2 className="type-h1 text-ink">Funded by the agencies that run the network</h2>
        <p className="type-lead mt-5 max-w-[42ch] text-ink-2">
          From {first} and {second} to {third} and national research programs, the people responsible for how we
          travel bring us their questions.
        </p>
        <TextLink href="/projects" className="mt-6 inline-flex text-body">
          See the funded projects
        </TextLink>
      </div>
    </Container>
  );
}

function Invite() {
  return (
    <Container className="w-full">
      <div className="max-w-[40rem]">
        <h2 className="type-h1 text-ink">Built to leave the lab</h2>
        <p className="type-lead mt-5 max-w-[40ch] text-ink-2">
          Every project ends in something people can use: tools, guidance and published research. Start with the
          work under way now.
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
