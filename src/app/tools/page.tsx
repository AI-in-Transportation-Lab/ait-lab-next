import type { Metadata } from "next";
import { Suspense } from "react";
import { toToolItem } from "@/components/tools/tool-item";
import { ToolsExplorer, ToolsExplorerFallback, type ToolsConfig } from "@/components/tools/tools-explorer";
import { BigStat } from "@/components/ui/big-stat";
import { Container } from "@/components/ui/container";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { getTools } from "@/lib/data/tools";
import { breadcrumbList, softwareApplication } from "@/lib/seo/jsonld";
import { buildMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildMetadata({
  title: "Tools",
  description:
    "Interactive crash and speed analysis tools from AIT Lab projects, including Shiny apps and web tools. Open each one live and see the project behind it.",
  path: "/tools",
});

const SCALES = [
  { value: "point", label: "Point" },
  { value: "segment", label: "Segment" },
  { value: "area", label: "Area" },
  { value: "route", label: "Route" },
  { value: "resource", label: "Resource" },
] as const;

export default function ToolsPage() {
  const tools = getTools();
  const items = tools.map(toToolItem);
  const shiny = tools.filter((t) => t.kind === "shiny").length;

  const config: ToolsConfig = {
    search: { key: "q", label: "Search tools", placeholder: "Title or description" },
    groups: [
      {
        key: "kind",
        label: "Kind",
        allLabel: "All",
        options: [
          { value: "shiny", label: "Shiny app", count: shiny },
          { value: "web", label: "Web tool", count: tools.length - shiny },
        ],
      },
      {
        key: "scale",
        label: "Scale",
        allLabel: "All scales",
        options: SCALES.map((s) => ({ ...s, count: tools.filter((t) => t.scale === s.value).length })).filter(
          (o) => o.count > 0,
        ),
      },
    ],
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
        intro="Working tools from our projects, open to anyone who wants to try them on real crash and speed data."
        meta={
          <div className="grid grid-cols-2 gap-x-6 text-left">
            <BigStat size="md" value={tools.length} label="tools" />
            <BigStat size="md" value={shiny} label="Shiny apps" />
          </div>
        }
      />
      <Section spacing="none" className="pb-16 pt-4 md:pb-24">
        <Container>
          <h2 className="sr-only">All tools</h2>
          <Suspense fallback={<ToolsExplorerFallback tools={items} config={config} />}>
            <ToolsExplorer tools={items} config={config} />
          </Suspense>
        </Container>
      </Section>
    </>
  );
}
