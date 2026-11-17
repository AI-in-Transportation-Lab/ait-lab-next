import type { Metadata } from "next";
import { Suspense } from "react";
import { ProjectsExplorer, ProjectsExplorerFallback, type ExplorerConfig } from "@/components/projects/projects-explorer";
import { SORT_OPTIONS } from "@/components/projects/project-sorts";
import { roleSlug, toListItem } from "@/components/projects/project-meta";
import { SponsorShareBar } from "@/components/visuals/sponsor-share-bar";
import { BigStat } from "@/components/ui/big-stat";
import { Container } from "@/components/ui/container";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { getProjects, getSponsors } from "@/lib/data/projects";
import { breadcrumbList } from "@/lib/seo/jsonld";
import { buildMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildMetadata({
  title: "Projects",
  description:
    "Every funded research project of the AIT Lab at Texas State University, for TxDOT, FHWA, NCHRP and other agencies, with sponsor, dates, status and our role.",
  path: "/projects",
});

const ROLES = ["PI", "Co-PI", "Institutional PI", "Key Researcher"] as const;

export default function ProjectsPage() {
  const projects = getProjects();
  const items = projects.map(toListItem);
  const sponsors = getSponsors();
  const ongoing = projects.filter((p) => p.status === "ongoing").length;
  const completed = projects.length - ongoing;
  const firstYear = Math.min(...projects.map((p) => p.start_date.year));

  const config: ExplorerConfig = {
    search: { key: "q", label: "Search projects", placeholder: "Title, number, sponsor or PI" },
    groups: [
      {
        key: "status",
        label: "Status",
        allLabel: "All",
        options: [
          { value: "ongoing", label: "Ongoing", count: ongoing },
          { value: "completed", label: "Completed", count: completed },
        ],
      },
      {
        key: "sponsor",
        label: "Sponsor",
        mode: "multi",
        allLabel: "All sponsors",
        options: sponsors.map((s) => ({ value: s.key, label: s.name, count: s.count })),
      },
      {
        key: "role",
        label: "Our role",
        allLabel: "All roles",
        options: ROLES.map((r) => ({
          value: roleSlug(r),
          label: r,
          count: projects.filter((p) => p.PI_role === r).length,
        })).filter((o) => o.count > 0),
      },
    ],
    sort: {
      key: "sort",
      label: "Sort",
      options: SORT_OPTIONS,
    },
  };

  return (
    <>
      <JsonLd data={breadcrumbList([{ name: "Projects", path: "/projects" }])} />
      <PageHeader
        title="Projects"
        intro={`Every project our sponsors have funded since ${firstYear}, from crash studies to roadway design.`}
        meta={
          <div className="grid grid-cols-3 gap-x-6 text-left">
            <BigStat size="md" value={projects.length} label="funded projects" />
            <BigStat size="md" value={ongoing} label="on the road now" />
            <BigStat size="md" value={completed} label="completed" />
          </div>
        }
      />
      <Section tone="surface" spacing="none" className="py-10 md:py-12" labelledBy="sponsor-share">
        <Container>
          <h2 id="sponsor-share" className="type-h3">
            Projects by sponsor
          </h2>
          <div className="mt-6 [&_[role=img]]:h-6 md:[&_[role=img]]:h-8 [&_[role=img]]:rounded-[3px] [&_li]:text-body">
            <SponsorShareBar sponsors={sponsors} />
          </div>
        </Container>
      </Section>
      <Section spacing="none" className="pb-16 pt-4 md:pb-24">
        <Container>
          <h2 className="sr-only">All projects</h2>
          <Suspense fallback={<ProjectsExplorerFallback projects={items} config={config} />}>
            <ProjectsExplorer projects={items} config={config} />
          </Suspense>
        </Container>
      </Section>
    </>
  );
}
