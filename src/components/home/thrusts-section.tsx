import { ArrowLeft, ArrowRight, ArrowUp } from "@phosphor-icons/react/dist/ssr";
import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/section";
import { TextLink } from "@/components/ui/text-link";
import { getProject } from "@/lib/data/projects";
import { getStory } from "@/lib/data/stories";
import { THRUSTS, type ThrustWork } from "./thrusts";
import { ThrustsStage, type StageStep } from "./thrusts/thrusts-stage";

/** A work link's href, or null when its project or story is gone from the data. */
function hrefFor(w: ThrustWork): string | null {
  if (w.kind === "project") return getProject(w.slug) ? `/projects/${w.slug}` : null;
  return getStory(w.slug) ? `/story/${w.slug}` : null;
}

/**
 * Right under the hero: the lab's four research thrusts as one scene. A single cloud of points takes a
 * form for each thrust as the reader scrolls (see `thrusts/thrusts-stage.tsx`). All words and links are
 * rendered here on the server; the client part only measures the scroll and draws.
 */
export function ThrustsSection() {
  const steps: StageStep[] = THRUSTS.map((t, i) => {
    const work = t.work
      .map((w) => ({ ...w, href: hrefFor(w) }))
      .filter((w): w is typeof w & { href: string } => w.href !== null);
    return {
      key: t.key,
      content: (
        <article aria-labelledby={`thrust-${t.key}`}>
          <p className="type-stat-md tabular text-paint-ink">{String(i + 1).padStart(2, "0")}</p>
          <h3 id={`thrust-${t.key}`} className="type-h2 mt-3 max-w-[14ch] text-ink lg:max-w-[18ch]">
            {t.title}
          </h3>
          <p className="mt-5 max-w-[46ch] text-body text-ink-2">{t.summary}</p>
          <p className="mt-4 max-w-[46ch] text-body text-ink">{t.fact}</p>
          {work.length ? (
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
              {work.map((w) => (
                <li key={w.slug}>
                  <TextLink href={w.href} className="text-body">
                    {w.label}
                  </TextLink>
                </li>
              ))}
            </ul>
          ) : null}
          {/* What the stage shows for this thrust. The arrow points at it: up on phones, where the stage sits
              above the words, and to the side the cloud takes on wide screens (the words alternate sides). */}
          <p data-thrusts-fig="" className="meta mt-6 flex max-w-[46ch] items-start gap-2">
            <ArrowUp size={14} weight="bold" aria-hidden="true" className="mt-0.5 shrink-0 lg:hidden" />
            {i % 2 === 0 ? (
              <ArrowRight size={14} weight="bold" aria-hidden="true" className="mt-0.5 hidden shrink-0 lg:block" />
            ) : (
              <ArrowLeft size={14} weight="bold" aria-hidden="true" className="mt-0.5 hidden shrink-0 lg:block" />
            )}
            <span>{t.figure}</span>
          </p>
        </article>
      ),
    };
  });

  return (
    <Section spacing="home" labelledBy="thrusts-title" className="pb-0! md:pb-0!">
      <Container>
        <Reveal>
          <h2 id="thrusts-title" className="type-h1 max-w-[12ch] text-ink lg:max-w-none">
            Research thrusts
          </h2>
        </Reveal>
      </Container>
      <ThrustsStage steps={steps} />
    </Section>
  );
}
