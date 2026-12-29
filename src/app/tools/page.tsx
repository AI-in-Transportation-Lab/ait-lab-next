import type { Metadata } from "next";
import { Suspense } from "react";
import { ToolCard, type ToolItem } from "@/components/tools/tool-card";
import { spreadTones, toToolItem } from "@/components/tools/tool-item";
import { ToolsExplorer, ToolsExplorerFallback, type ToolsConfig } from "@/components/tools/tools-explorer";
import { BigStat } from "@/components/ui/big-stat";
import { Container } from "@/components/ui/container";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { getTools, TOOL_CATEGORIES } from "@/lib/data/tools";
import { getResearchAreas } from "@/lib/research-areas";
import { breadcrumbList, softwareApplication } from "@/lib/seo/jsonld";
import { buildMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildMetadata({
  title: "Tools",
  description:
    "Dashboards, project demos, paper companion sites and research software from the AIT Lab, from Shiny crash data apps to tools that run on your own machine.",
  path: "/tools",
});

const FEATURED_TOOL_URLS = [
  "https://pedestrian-fatal-dashboard.vercel.app/",
  "https://cognitivesky.gaurabchhetri.com.np/",
  "https://github.com/gauravfs-14/intelligiXL",
  "https://pozapas.github.io/mental-explorer-lab/",
  "https://last-leg-impairment.vercel.app/",
];

const MORE_TOOL_URLS = [
  "https://aitlab.shinyapps.io/0_7144_V03/",
  "https://ai-in-transportation-lab.github.io/emphasis_area_dashboard/",
  "https://signal-or-noise-dusky.vercel.app/",
  "https://aitlab.shinyapps.io/av-arm/",
  "https://txdot-intersection-atlas.vercel.app/",
  "https://txdot-direction-atlas.vercel.app/",
];

function ToolShowcase({
  title,
  id,
  tools,
  fullDescription = false,
}: {
  title: string;
  id: string;
  tools: ToolItem[];
  fullDescription?: boolean;
}) {
  return (
    <Section labelledBy={id} rule>
      <Container>
        <h2 id={id} className="type-h2 mb-8 text-ink">{title}</h2>
        <ul className="m-0 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => (
            <li key={tool.slug} className="min-w-0">
              <ToolCard
                tool={tool}
                as="div"
                fullDescription={fullDescription}
                priority={tool.url === FEATURED_TOOL_URLS[0]}
              />
            </li>
          ))}
        </ul>
      </Container>
    </Section>
  );
}

export default function ToolsPage() {
  const tools = getTools();
  const items = spreadTones(tools.map(toToolItem));
  const itemsByUrl = new Map(items.map((tool) => [tool.url, tool]));
  const featured = FEATURED_TOOL_URLS.flatMap((url) => itemsByUrl.get(url) ?? []);
  const moreTools = MORE_TOOL_URLS.flatMap((url) => itemsByUrl.get(url) ?? []);
  const categories = TOOL_CATEGORIES.map((c) => ({
    ...c,
    count: tools.filter((t) => t.category === c.value).length,
  })).filter((c) => c.count > 0);
  const kinds = [
    { value: "web", label: "Web tool" },
    { value: "shiny", label: "Shiny app" },
    { value: "local", label: "Runs locally" },
  ].map((k) => ({ ...k, count: tools.filter((t) => t.kind === k.value).length }));
  const withCode = tools.filter((t) => t.repo).length;
  const areas = getResearchAreas()
    .map((a) => ({ value: a.slug, label: a.name, count: items.filter((t) => t.areas.includes(a.slug)).length }))
    .filter((o) => o.count > 0);

  const config: ToolsConfig = {
    search: { key: "q", label: "Search tools", placeholder: "Title or description" },
    groups: [
      { key: "category", label: "Category", allLabel: "All", options: categories },
      { key: "area", label: "Research area", mode: "multi", options: areas },
      { key: "kind", label: "Platform", allLabel: "All", options: kinds, dropdown: true },
      {
        key: "code",
        label: "Source code",
        allLabel: "All",
        options: [{ value: "yes", label: "Has code", count: withCode }],
      },
    ],
    sort: {
      key: "sort",
      label: "Sort",
      options: [
        { value: "newest", label: "Newest first" },
        { value: "oldest", label: "Oldest first" },
        { value: "title", label: "A to Z" },
      ],
    },
  };

  return (
    <>
      <JsonLd
        data={[
          breadcrumbList([{ name: "Tools", path: "/tools" }]),
          ...tools.map((t) =>
            softwareApplication({ name: t.title, url: t.url, description: t.description, image: t.image }),
          ),
        ]}
      />
      <PageHeader
        title="Tools"
        intro="Working tools from our projects and papers, from dashboards on real crash and speed data to software you can run yourself."
        meta={
          <div className="grid grid-cols-2 gap-x-6 text-left">
            <BigStat size="md" value={tools.length} label="tools" />
            <BigStat size="md" value={withCode} label="with source code" />
          </div>
        }
      />
      <ToolShowcase title="Featured tools" id="featured-tools" tools={featured} fullDescription />
      <ToolShowcase title="More tools" id="more-tools" tools={moreTools} />
      <Section spacing="none" labelledBy="all-tools" className="pb-16 pt-4 md:pb-24">
        <Container>
          <h2 id="all-tools" className="type-h2 mb-8 text-ink">All tools</h2>
          <Suspense fallback={<ToolsExplorerFallback tools={items} config={config} />}>
            <ToolsExplorer tools={items} config={config} />
          </Suspense>
        </Container>
      </Section>
    </>
  );
}
