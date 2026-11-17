import { Card, CardFooter, CardLink } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/ui/reveal";
import { RouteShield } from "@/components/ui/route-shield";
import { Section } from "@/components/ui/section";
import { TextLink } from "@/components/ui/text-link";
import { getOngoingProjects } from "@/lib/data/projects";
import { endsLabel, sponsorBand } from "./band";
import { GantryRow } from "./gantry-row";

/** Section 2. Ongoing projects as gantry signs: a beam across the row, a sign hanging from it per project. */
export function OngoingSection() {
  const projects = getOngoingProjects();
  return (
    <Section spacing="home" labelledBy="ongoing-title" className="overflow-hidden">
      <Container>
        <Reveal>
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <h2 id="ongoing-title" className="type-h2 max-w-[14ch] text-ink">
                On the road now
              </h2>
              <p className="mt-4 max-w-[48ch] text-body text-ink-2">
                {projects.length} projects are under way.
              </p>
            </div>
            <TextLink href="/projects?status=ongoing" className="text-body">
              All projects
            </TextLink>
          </div>
        </Reveal>
      </Container>
      <Reveal delay={0.1} className="mt-6">
        <GantryRow label="Ongoing projects" count={projects.length} skipTo="#timeline-title">
          {projects.map((p) => (
            <li
              key={p.slug}
              className="relative w-[min(78vw,320px)] shrink-0 snap-start before:absolute before:-top-6 before:-left-2 before:-right-2 before:h-2 before:bg-line-strong after:absolute after:-top-4 after:left-10 after:h-4 after:w-[calc(100%-5rem)] after:border-x-2 after:border-line-strong after:content-['']"
            >
              <Card interactive className="rounded-[10px] border-2 border-line-strong">
                <div className="flex items-start gap-4">
                  <RouteShield number={p.number} initials={p.sponsor.slice(0, 2)} band={sponsorBand(p.sponsor)} size="lg" />
                  <p className="meta pt-1">{endsLabel(p.end_date.label)}</p>
                </div>
                <h3 className="type-card clamp-3 mb-4 mt-5 text-ink" title={p.title}>
                  <CardLink href={`/projects/${p.slug}`}>{p.title}</CardLink>
                </h3>
                <CardFooter className="border-t border-line">
                  <p className="clamp-2 text-small font-medium text-ink-2">{p.sponsor}</p>
                </CardFooter>
              </Card>
            </li>
          ))}
        </GantryRow>
      </Reveal>
    </Section>
  );
}
