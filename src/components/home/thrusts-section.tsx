import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/section";
import { TextLink } from "@/components/ui/text-link";
import { getProject } from "@/lib/data/projects";
import { getStory } from "@/lib/data/stories";
import { THRUSTS, type ThrustWork } from "./thrusts";

/** A work link's href, or null when its project or story is gone from the data. */
function hrefFor(w: ThrustWork): string | null {
  if (w.kind === "project") return getProject(w.slug) ? `/projects/${w.slug}` : null;
  return getStory(w.slug) ? `/story/${w.slug}` : null;
}

/**
 * Right under the hero: the lab's four research thrusts, numbered like a plan sheet: each has a
 * short case for the thrust, three lines of focus and links to real projects and surveys behind it.
 */
export function ThrustsSection() {
  return (
    <Section spacing="home" labelledBy="thrusts-title">
      <Container>
        <Reveal>
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <h2 id="thrusts-title" className="type-h1 max-w-[12ch] text-ink">
              Four research thrusts
            </h2>
            <p className="type-lead max-w-[42ch]">
              The data to prevent serious crashes already exist. We build the methods to read them and the tools
              agencies use to act on them.
            </p>
          </div>
        </Reveal>
        <ol className="mt-14 grid gap-x-12 gap-y-16 md:mt-20 md:grid-cols-2 lg:gap-x-16">
          {THRUSTS.map((t, i) => {
            const work = t.work
              .map((w) => ({ ...w, href: hrefFor(w) }))
              .filter((w): w is typeof w & { href: string } => w.href !== null);
            return (
              <li key={t.key} className="min-w-0">
                <Reveal delay={(i % 2) * 0.06}>
                  <article aria-labelledby={`thrust-${t.key}`} className="border-t-2 border-line-strong pt-6">
                    <p className="meta tabular text-paint-ink">{String(i + 1).padStart(2, "0")}</p>
                    <h3 id={`thrust-${t.key}`} className="type-h2-md mt-3 max-w-[20ch] text-ink">
                      {t.title}
                    </h3>
                    <p className="mt-5 max-w-[56ch] text-body text-ink-2">{t.summary}</p>
                    <ul className="mt-6 border-b border-line">
                      {t.focus.map((f) => (
                        <li key={f} className="border-t border-line py-3 text-body text-ink">
                          {f}
                        </li>
                      ))}
                    </ul>
                    {work.length ? (
                      <div className="mt-6">
                        <p className="meta">Selected work</p>
                        <ul className="mt-3 flex flex-col gap-2.5">
                          {work.map((w) => (
                            <li key={w.slug}>
                              <TextLink href={w.href} className="text-body">
                                {w.label}
                              </TextLink>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </article>
                </Reveal>
              </li>
            );
          })}
        </ol>
      </Container>
    </Section>
  );
}
