import Image from "next/image";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { NewTabNote } from "@/components/ui/new-tab-note";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/section";
import { TextLink } from "@/components/ui/text-link";
import { getTools, type Tool } from "@/lib/data/tools";

/** Three tools with screenshots: a point, a route and an area tool, first match in source order. Deterministic. */
function pickTools(tools: Tool[]): Tool[] {
  const withImage = tools.filter((t) => t.image && t.imageSize && t.url);
  const used = new Set<string>();
  const take = (scale: Tool["scale"], kind?: Tool["kind"]) => {
    const t = withImage.find((x) => x.scale === scale && (!kind || x.kind === kind) && !used.has(x.slug));
    if (t) used.add(t.slug);
    return t;
  };
  const picks = [take("point", "shiny"), take("route"), take("area", "shiny")].filter((t): t is Tool => Boolean(t));
  for (const t of withImage) {
    if (picks.length >= 3) break;
    if (!used.has(t.slug)) picks.push(t);
  }
  return picks.slice(0, 3);
}

/** A screenshot, the tool's name and one link. Nothing else, so the row stays quiet. */
function ToolTile({ tool }: { tool: Tool }) {
  return (
    <Card
      as="article"
      interactive
      media={
        <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden border-b border-line bg-bg">
          <Image
            src={tool.image!}
            alt={`Screenshot of ${tool.title}`}
            fill
            sizes="(min-width: 1024px) 440px, (min-width: 768px) 50vw, 100vw"
            className="object-cover object-top transition-transform duration-500 ease-road group-hover:scale-[1.03] motion-reduce:transition-none"
          />
        </div>
      }
    >
      <h3 className="type-card clamp-2 text-ink" title={tool.title}>
        {tool.title}
      </h3>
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

/** Section 4. Three real tool screenshots in one row, with a link to the full list. */
export function ToolsSection() {
  const all = getTools();
  const picks = pickTools(all);
  return (
    <Section spacing="home" labelledBy="tools-title">
      <Container>
        <Reveal>
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <h2 id="tools-title" className="type-h2 max-w-[14ch] text-ink">
                Tools you can open
              </h2>
              <p className="mt-4 max-w-[48ch] text-body text-ink-2">
                Interactive tools that put our crash research to work.
              </p>
            </div>
            <TextLink href="/tools" className="text-body">
              All {all.length} tools
            </TextLink>
          </div>
        </Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {picks.map((t, i) => (
            <Reveal key={t.slug} delay={i * 0.06} className="h-full">
              <ToolTile tool={t} />
            </Reveal>
          ))}
        </div>
      </Container>
    </Section>
  );
}
