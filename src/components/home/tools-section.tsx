import Image from "next/image";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { GuideSign } from "@/components/ui/guide-sign";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/section";
import { getTools, type Tool } from "@/lib/data/tools";
import { NewTabNote } from "@/components/ui/new-tab-note";

const SCALE_LABEL: Record<Tool["scale"], string> = {
  point: "point scale",
  segment: "segment scale",
  area: "area scale",
  route: "route scale",
  resource: "resource",
};

/** Six tools with screenshots: one per scale, first match in source order. Deterministic. */
function pickTools(tools: Tool[]): Tool[] {
  const withImage = tools.filter((t) => t.image && t.imageSize && t.url);
  const used = new Set<string>();
  const take = (scale: Tool["scale"], kind?: Tool["kind"]) => {
    const t = withImage.find((x) => x.scale === scale && (!kind || x.kind === kind) && !used.has(x.slug));
    if (t) used.add(t.slug);
    return t;
  };
  const picks = [
    take("point", "shiny"),
    take("route"),
    take("area", "shiny"),
    take("segment", "shiny"),
    take("resource", "web"),
    take("area", "web"),
  ].filter((t): t is Tool => Boolean(t));
  for (const t of withImage) {
    if (picks.length >= 6) break;
    if (!used.has(t.slug)) picks.push(t);
  }
  return picks.slice(0, 6);
}

/** Bento: spans on a 12 column grid per row. Every tile in a row shares one image height. */
const SPANS = [
  "lg:col-span-7",
  "lg:col-span-5",
  "lg:col-span-5",
  "lg:col-span-7",
  "lg:col-span-6",
  "lg:col-span-6",
];
const IMG_H = [
  "h-52 sm:h-64 lg:h-80",
  "h-52 sm:h-64 lg:h-80",
  "h-52 sm:h-64 lg:h-72",
  "h-52 sm:h-64 lg:h-72",
  "h-52 sm:h-64 lg:h-64",
  "h-52 sm:h-64 lg:h-64",
];

function ToolTile({ tool, index }: { tool: Tool; index: number }) {
  const sizes = SPANS[index].includes("7") ? "(min-width: 1024px) 800px, 100vw" : "(min-width: 1024px) 560px, 100vw";
  return (
    <Card
      as="article"
      interactive
      media={
        <div className={`relative w-full shrink-0 overflow-hidden border-b border-line bg-bg ${IMG_H[index]}`}>
          <Image
            src={tool.image!}
            alt={`Screenshot of ${tool.title}`}
            fill
            sizes={sizes}
            className="object-cover object-top transition-transform duration-500 ease-road group-hover:scale-[1.03] motion-reduce:transition-none"
          />
        </div>
      }
    >
      <p className="meta">
        {tool.kindLabel}, {SCALE_LABEL[tool.scale]}
      </p>
      <h3 className="type-card clamp-2 mt-2 text-ink" title={tool.title}>
        {tool.title}
      </h3>
      <p className="clamp-3 mt-2 text-small text-ink-2">{tool.description}</p>
      <div className="mt-auto pt-4">
        <a
          href={tool.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-1.5 rounded text-small font-semibold text-ink underline decoration-paint-ink decoration-2 underline-offset-4 transition-[text-decoration-color] duration-150 ease-road hover:[text-decoration-style:dashed] focus-visible:shadow-none focus-visible:outline-none after:absolute after:inset-0 after:rounded focus-visible:after:outline-2 focus-visible:after:-outline-offset-4 focus-visible:after:outline-ink focus-visible:after:shadow-[inset_0_0_0_2px_var(--paint)]"
        >
          Open tool
          <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
          <span className="sr-only">: {tool.title}</span>
          <NewTabNote />
        </a>
      </div>
    </Card>
  );
}

/** Section 4. A bento of six real tool screenshots with a green sign linking to all of them. */
export function ToolsSection() {
  const all = getTools();
  const picks = pickTools(all);
  return (
    <Section spacing="home" labelledBy="tools-title">
      <Container>
        <Reveal>
          <div className="grid gap-x-10 gap-y-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <h2 id="tools-title" className="type-h2 max-w-[14ch] text-ink">
                Tools you can open
              </h2>
              <p className="type-lead mt-5 max-w-[46ch]">
                Interactive tools that put our crash research to work.
              </p>
            </div>
            <div className="lg:col-span-5">
              <GuideSign href="/tools" arrow="right" size="sm" title={`All ${all.length} tools`}>
                Everything the lab has built
              </GuideSign>
            </div>
          </div>
        </Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-12">
          {picks.map((t, i) => (
            <Reveal key={t.slug} delay={(i % 2) * 0.08} className={`${SPANS[i]} h-full`}>
              <ToolTile tool={t} index={i} />
            </Reveal>
          ))}
        </div>
      </Container>
    </Section>
  );
}
