import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/ui/reveal";
import { RouteShield } from "@/components/ui/route-shield";
import { Section } from "@/components/ui/section";
import { TextLink } from "@/components/ui/text-link";
import { getProject } from "@/lib/data/projects";
import { getResearchAreas } from "@/lib/research-areas";
import { sponsorBand } from "./band";

/**
 * Section 5. Research areas as big display names in one ruled list. At lg and up each row's shields and
 * count are always laid out and only fade in on hover or focus, so nothing shifts. Below lg they stay visible.
 */
export function ResearchSection() {
  const areas = getResearchAreas();
  return (
    <Section spacing="home" tone="surface" labelledBy="research-title">
      <Container>
        <Reveal>
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <h2 id="research-title" className="type-h1 text-ink">
              What we study
            </h2>
            <div className="max-w-[40ch]">
              <p className="type-lead">
                From crash prediction to rail crossings and automated vehicles.
              </p>
              <TextLink href="/research" className="mt-4 inline-flex text-body">
                All research
              </TextLink>
            </div>
          </div>
        </Reveal>
        <ul className="mt-14 border-t-2 border-line-strong md:mt-20">
          {areas.map((area, i) => {
            const projects = area.projectSlugs
              .map((s) => getProject(s))
              .filter((p): p is NonNullable<typeof p> => Boolean(p))
              .slice(0, 4);
            return (
              <li key={area.slug} className="border-b border-line">
                <Reveal delay={Math.min(i, 5) * 0.04}>
                  <Link
                    href={`/research#${area.slug}`}
                    className="group/row grid items-center gap-x-8 gap-y-4 py-6 transition-colors duration-150 ease-road hover:bg-bg focus-visible:bg-bg md:py-8 lg:grid-cols-12 lg:px-4 lg:-mx-4"
                  >
                    <span className="type-h2-md text-ink transition-colors duration-150 ease-road group-hover/row:text-paint-ink group-focus-visible/row:text-paint-ink lg:col-span-6">
                      {area.name}
                    </span>
                    <span aria-hidden="true" className="flex min-h-12 items-center gap-2 transition-opacity duration-300 ease-road lg:col-span-4 lg:opacity-35 lg:group-hover/row:opacity-100 lg:group-focus-visible/row:opacity-100">
                      {projects.map((p) => (
                        <RouteShield
                          key={p.slug}
                          number={p.number}
                          initials={p.sponsor.slice(0, 2)}
                          band={sponsorBand(p.sponsor)}
                          size="md"
                        />
                      ))}
                    </span>
                    <span className="flex items-center justify-between gap-4 lg:col-span-2 lg:justify-end">
                      <span className="meta tabular">{area.projectSlugs.length} {area.projectSlugs.length === 1 ? "project" : "projects"}</span>
                      <ArrowRight
                        size={24}
                        weight="bold"
                        aria-hidden="true"
                        className="text-ink-3 transition-[transform,color] duration-150 ease-road group-hover/row:translate-x-0.5 group-hover/row:text-paint-ink"
                      />
                    </span>
                  </Link>
                </Reveal>
              </li>
            );
          })}
        </ul>
      </Container>
    </Section>
  );
}
