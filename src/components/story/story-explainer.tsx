import { BigStat } from "@/components/ui/big-stat";
import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/section";
import { signFrameClass } from "@/components/ui/guide-sign";
import { cn } from "@/lib/cn";
import type { Story } from "@/lib/data/stories";
import { StoryInterchange } from "./story-cover";

/** The one-sentence version of the paper next to the numbers that back it. */
export function StoryGlance({ story }: { story: Story }) {
  if (!story.tldr && !story.stats.length) return null;
  const stats = story.stats.slice(0, 4);
  return (
    <Section spacing="page" labelledBy="at-a-glance">
      <Container>
        <h2 id="at-a-glance" className="sr-only">
          At a glance
        </h2>
        <div className="grid gap-x-16 gap-y-12 lg:grid-cols-12 lg:items-center">
          {story.tldr ? (
            <Reveal className={stats.length ? "lg:col-span-7" : "lg:col-span-9"}>
              <p className="type-h2-md max-w-[26ch] text-ink">{story.tldr}</p>
            </Reveal>
          ) : null}
          {stats.length ? (
            <ul
              className={cn(
                "m-0 grid list-none grid-cols-2 gap-x-8 gap-y-10 border-l-2 border-paint p-0 pl-6 sm:pl-8",
                story.tldr ? "lg:col-span-5" : "lg:col-span-12 lg:grid-cols-4",
              )}
            >
              {stats.map((s, i) => (
                <li key={s.label} className={cn("min-w-0", stats.length === 3 && i === 0 && "col-span-2")}>
                  <BigStat size="md" value={s.value} suffix={s.suffix} label={s.label} />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Container>
    </Section>
  );
}

/** Three findings, numbered, in plain columns. */
export function StoryTakeaways({ story }: { story: Story }) {
  if (!story.takeaways.length) return null;
  return (
    <Section spacing="page" rule labelledBy="takeaways">
      <Container>
        <h2 id="takeaways" className="type-h2-md text-ink">
          {story.takeaways.length === 3 ? "Three things to know" : "What to know"}
        </h2>
        <ol className="m-0 mt-10 grid list-none gap-x-12 gap-y-10 p-0 md:grid-cols-3">
          {story.takeaways.map((t, i) => (
            <li key={t} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4">
              <span aria-hidden="true" className="type-h3 tabular text-paint-ink">
                {i + 1}
              </span>
              <p className="pt-1 text-body text-ink-2">{t}</p>
            </li>
          ))}
        </ol>
      </Container>
    </Section>
  );
}

/** The paper's open problems on a guide-sign band. */
export function StoryRoadAhead({ story }: { story: Story }) {
  if (!story.open_problems.length) return null;
  return (
    <Section spacing="none" labelledBy="road-ahead" className="pb-14 md:pb-20">
      <Container>
        <div className={cn("sign-scope relative rounded-sign bg-sign px-6 py-10 text-sign-ink sm:px-10 md:px-16 md:py-14", signFrameClass)}>
          <div className="relative">
            <h2 id="road-ahead" className="type-h2 text-sign-ink">
              The road ahead
            </h2>
            <ol className="mt-10 grid list-none gap-x-12 gap-y-10 p-0 md:grid-cols-2">
              {story.open_problems.map((p, i) => (
                <li
                  key={p.title}
                  className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 md:[&:last-child:nth-child(odd)]:col-span-2"
                >
                  <span aria-hidden="true" className="type-h3 tabular text-sign-ink">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <h3 className="type-card text-sign-ink">{p.title}</h3>
                    <p className="mt-2 max-w-[62ch] text-body font-medium text-sign-ink">{p.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Container>
    </Section>
  );
}

/** The paper's organizing scheme as an interchange of exits. */
export function StoryTaxonomySection({ story }: { story: Story }) {
  if (!story.taxonomy) return null;
  return (
    <Section spacing="page" rule labelledBy="taxonomy">
      <Container>
        <h2 id="taxonomy" className="type-h2-md text-ink">
          {story.taxonomy.title ?? "How we organized the field"}
        </h2>
        <StoryInterchange taxonomy={story.taxonomy} headingId="taxonomy" />
      </Container>
    </Section>
  );
}
