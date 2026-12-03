import type { Metadata } from "next";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { BigStat } from "@/components/ui/big-stat";
import { AreaSection, type AreaPaper } from "@/components/research/area-section";
import { JumpNav } from "@/components/research/jump-nav";
import { getProjects } from "@/lib/data/projects";
import { getTools } from "@/lib/data/tools";
import { toToolItem } from "@/components/tools/tool-item";
import { getPublications } from "@/lib/data/publications";
import { getPaperKeywords, getResearchAreas } from "@/lib/research-areas";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbList } from "@/lib/seo/jsonld";

export const metadata: Metadata = buildMetadata({
  title: "Research areas",
  description:
    "What the AIT Lab studies: crash prediction, pedestrians and bicyclists, speed management, roadway design, pavement markings, traffic data, rail crossings, automated vehicles and machine learning, with the projects, tools and papers behind each.",
  path: "/research",
});

/** Short pill labels for the jump row. The chapter headings use the full area names. */
const SHORT: Record<string, string> = {
  "crash-prediction": "Crash prediction",
  "vulnerable-road-users": "Pedestrians and bicyclists",
  "speed-management": "Speed management",
  "roadway-design": "Roadway design",
  "pavement-markings": "Pavement markings",
  "traffic-data": "Traffic data",
  "rail-crossings": "Rail crossings",
  "automated-vehicles": "Automated vehicles",
  "text-mining-ai": "Machine learning",
};

export default async function ResearchPage() {
  const areas = getResearchAreas();
  const projects = new Map(getProjects().map((p) => [p.slug, p]));
  const tools = new Map(getTools().map((t) => [t.slug, toToolItem(t)]));
  const pubs = await getPublications();

  const tagged = new Set(areas.flatMap((a) => a.projectSlugs)).size;

  const papersFor = (slug: string): AreaPaper[] => {
    if (!pubs.ok) return [];
    const keys = getPaperKeywords(slug);
    return pubs.items
      .filter((p) => p.year > 0 && keys.some((k) => new RegExp(k.source, /[A-Z]/.test(k.source) ? "" : "i").test(p.title)))
      .slice(0, 3);
  };

  return (
    <>
      <JsonLd data={breadcrumbList([{ name: "Research", path: "/research" }])} />
      <PageHeader
        title="Crashes, roads and the people on them"
        titleSize="xl"
        intro="Our work aims at fewer crashes and safer roads for everyone who uses them."
        meta={
          <div className="grid grid-cols-2 gap-x-10 gap-y-6 text-left">
            <BigStat size="md" value={areas.length} label="research areas" />
            <BigStat size="md" value={tagged} label="projects in an area" source={`of ${projects.size} funded projects`} />
          </div>
        }
      />
      <JumpNav areas={areas.map((a) => ({ slug: a.slug, name: a.name, label: SHORT[a.slug] ?? a.name, count: a.projectSlugs.length }))} />
      {areas.map((area, i) => (
        <AreaSection
          key={area.slug}
          area={area}
          side={i % 2 === 0 ? "left" : "right"}
          projects={area.projectSlugs.map((s) => projects.get(s)!).filter(Boolean)}
          tools={area.toolSlugs.map((s) => tools.get(s)!).filter(Boolean)}
          papers={papersFor(area.slug)}
        />
      ))}
    </>
  );
}
