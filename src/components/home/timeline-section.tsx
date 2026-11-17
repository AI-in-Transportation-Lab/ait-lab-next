import { BigStat } from "@/components/ui/big-stat";
import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/section";
import { LaneTimeline } from "@/components/visuals/lane-timeline";
import { getProjects } from "@/lib/data/projects";
import { toTimelineProjects } from "@/lib/timeline";

/** Section 3. A full-bleed surface band: a huge heading, one big number, then every project as a lane. */
export function TimelineSection() {
  const projects = getProjects();
  const firstYear = Math.min(...projects.map((p) => p.start_date.year));
  return (
    <Section spacing="home" tone="surface" labelledBy="timeline-title">
      <Container>
        <Reveal>
          <div className="grid gap-x-10 gap-y-10 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <h2 id="timeline-title" className="type-h1 max-w-[16ch] text-ink">
                Every funded project, lane by lane
              </h2>
              <p className="type-lead mt-6 max-w-[52ch]">
                Every project we have run since {firstYear}.
              </p>
            </div>
            <BigStat
              value={projects.length}
              label="funded projects"
              className="lg:col-span-4 lg:items-end lg:text-right"
            />
          </div>
        </Reveal>
      </Container>
      {/* Without JavaScript the chart cannot measure itself, so show the grouped list instead. */}
      <noscript>
        <style>
          {
            "#timeline-chart .max-md\\:hidden{display:none!important}#timeline-chart .md\\:hidden{display:block!important}"
          }
        </style>
      </noscript>
      <div id="timeline-chart">
        <Reveal
          delay={0.1}
          className="mx-auto mt-14 w-full max-w-[1920px] px-4 sm:px-6 lg:px-8 md:mt-20"
        >
          <LaneTimeline projects={toTimelineProjects(projects)} />
        </Reveal>
      </div>
    </Section>
  );
}
