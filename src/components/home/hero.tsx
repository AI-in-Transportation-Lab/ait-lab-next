import { ArrowDown, ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import Link from "next/link";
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

/** Chapter 1. The H1 is first in the HTML and needs no JavaScript. */
function Welcome() {
  return (
    <Container className="w-full">
      <div className="max-w-[64rem]">
        <h1
          id="hero-title"
          style={{ fontSize: "clamp(52px, min(7.6vw, 14dvh), 136px)" }}
          className="type-hero max-w-[9ch] text-ink sm:max-w-[12ch] md:max-w-none"
        >
          <span className="hero-line block overflow-hidden pb-[0.06em]">
            <span style={{ animationDelay: "60ms" }}>AI for every mile</span>
          </span>
          <span className="hero-line block overflow-hidden pb-[0.06em]">
            <span style={{ animationDelay: "160ms" }}>of the road</span>
          </span>
        </h1>
        <p className="hero-up type-lead mt-5 max-w-[40ch] text-ink-2" style={{ animationDelay: "380ms" }}>
          At Texas State University, we turn transportation data into evidence that helps agencies build safer,
          smarter roads.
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
  const areas = getResearchAreas();
  return (
    <Container className="w-full">
      <div className="max-w-[44rem]">
        <h2 className="type-h1 text-ink">The whole road, not just the crash</h2>
        <p className="type-lead mt-5 max-w-[42ch] text-ink-2">
          Safety lives in every part of the system: how people travel, how roads are designed, how vehicles are
          changing. Our research follows it there.
        </p>
        <ul className="mt-6 flex max-w-[40rem] flex-wrap gap-2">
          {areas.map((a) => (
            <li key={a.slug}>
              <Link
                href={`/research#${a.slug}`}
                className="inline-flex min-h-10 items-center rounded border-2 border-line-strong px-3.5 text-[15px] font-semibold leading-none text-ink transition-colors duration-150 hover:border-ink hover:bg-line"
              >
                {a.name}
              </Link>
            </li>
          ))}
        </ul>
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
        <h2 className="type-h1 text-ink">Funded by the agencies that run the roads</h2>
        <p className="type-lead mt-5 max-w-[40ch] text-ink-2">
          From Texas corridors to national research programs, the people responsible for the network bring us
          their questions.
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
        <h2 className="type-h1 text-ink">Built to leave the lab</h2>
        <p className="type-lead mt-5 max-w-[40ch] text-ink-2">
          Every project ends in something people can use: tools, guidance and published research. Start with the
          work on the road now.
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
