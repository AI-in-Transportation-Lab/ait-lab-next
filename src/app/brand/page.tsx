import type { Metadata } from "next";
import Image from "next/image";
import { DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { publicFileSize } from "@/components/theses/file-size";
import { cn } from "@/lib/cn";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbList } from "@/lib/seo/jsonld";

export const metadata: Metadata = buildMetadata({
  title: "Brand",
  description: "Download the AIT Lab logo in SVG and PNG, for light and dark backgrounds, with notes on using it.",
  path: "/brand",
});

type Variant = {
  name: string;
  use: string;
  /** File name without extension in public/brand; both .svg and .png exist. */
  file: string;
  /** PNG width in pixels, as written by scripts/brand-assets.mjs. */
  pngWidth: number;
  /** Preview background: the colour the file is made for. */
  stage: "paper" | "ink";
  /** Preview image size, from the SVG's own width and height. */
  width: number;
  height: number;
};

const VARIANTS: Variant[] = [
  { name: "Logo", use: "For light backgrounds.", file: "logo-full", pngWidth: 2400, stage: "paper", width: 687, height: 144 },
  { name: "Logo, white", use: "For dark backgrounds and photos.", file: "logo-full-white", pngWidth: 2400, stage: "ink", width: 687, height: 144 },
  { name: "Mark", use: "Where the full logo will not fit.", file: "logo-mark", pngWidth: 1024, stage: "paper", width: 112, height: 112 },
  { name: "Mark, white", use: "The mark on dark backgrounds.", file: "logo-mark-white", pngWidth: 1024, stage: "ink", width: 112, height: 112 },
  { name: "App icon", use: "Profile pictures and app icons.", file: "logo-tile", pngWidth: 1024, stage: "paper", width: 112, height: 112 },
];

const COLORS = [
  { name: "Ink", hex: "#15171A", swatch: "bg-brand-ink" },
  { name: "Yellow", hex: "#F5C400", swatch: "bg-brand-yellow" },
  { name: "White", hex: "#FFFFFF", swatch: "bg-brand-white" },
];

const ZIP = "/brand/ait-lab-logos.zip";

/** "SVG, 2 KB" from the build-time size table. */
function fileLabel(kind: "SVG" | "PNG", href: string, extra?: string) {
  const size = publicFileSize(href);
  return [kind, extra, size].filter(Boolean).join(", ");
}

export default function BrandPage() {
  return (
    <>
      <JsonLd data={breadcrumbList([{ name: "Brand", path: "/brand" }])} />
      <PageHeader
        title="Brand"
        intro="Our logo, ready to use when you write about the lab or our work."
        actions={
          <Button href={ZIP} download iconStart={<DownloadSimple size={18} weight="bold" aria-hidden="true" />}>
            {`Download all (${publicFileSize(ZIP) ?? "ZIP"})`}
          </Button>
        }
      />

      <Section spacing="page" labelledBy="logos-h2">
        <Container>
          <h2 id="logos-h2" className="sr-only">
            Logo files
          </h2>
          <ul className="m-0 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {VARIANTS.map((v) => {
              const svg = `/brand/${v.file}.svg`;
              const png = `/brand/${v.file}.png`;
              return (
                <li key={v.file} className="flex h-full min-w-0 flex-col overflow-hidden rounded border border-line bg-surface">
                  {/* The logo on the background it is made for, the same in both themes. */}
                  <div
                    className={cn(
                      "flex aspect-[16/10] items-center justify-center border-b border-line p-[12%]",
                      v.stage === "ink" ? "bg-brand-ink" : "bg-brand-paper",
                    )}
                  >
                    <Image
                      src={svg}
                      alt={`AIT Lab ${v.name.toLowerCase()}`}
                      width={v.width}
                      height={v.height}
                      unoptimized
                      className={cn("h-auto max-h-full w-auto", v.width > v.height ? "max-w-full" : "max-w-[45%]")}
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <h3 className="type-card text-ink">{v.name}</h3>
                    <p className="mt-2 text-small text-ink-2">{v.use}</p>
                    <div className="mt-auto flex flex-wrap gap-2 pt-5">
                      <Button href={svg} download variant="secondary" iconStart={<DownloadSimple size={18} weight="bold" aria-hidden="true" />}>
                        {fileLabel("SVG", svg)}
                        <span className="sr-only">: {v.name}</span>
                      </Button>
                      <Button href={png} download variant="secondary" iconStart={<DownloadSimple size={18} weight="bold" aria-hidden="true" />}>
                        {fileLabel("PNG", png, `${v.pngWidth} px`)}
                        <span className="sr-only">: {v.name}</span>
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Container>
      </Section>

      <Section spacing="page" tone="surface" labelledBy="use-h2">
        <Container>
          <div className="grid gap-x-12 gap-y-8 lg:grid-cols-12">
            <h2 id="use-h2" className="type-h2 text-ink lg:col-span-4">
              Using the logo
            </h2>
            <div className="min-w-0 lg:col-span-8">
              <p className="max-w-[60ch] text-body text-ink-2">
                The mark is the letter A drawn as a road in perspective, with the centerline as its crossbar.
              </p>
              <ul className="mt-6 max-w-[60ch] list-disc space-y-2 pl-5 text-body text-ink-2 marker:text-paint-ink">
                <li>Use the dark logo on light backgrounds and the white logo on dark ones.</li>
                <li>Leave clear space around it of at least a quarter of the mark&rsquo;s width.</li>
                <li>Keep the mark at least 16 pixels tall.</li>
                <li>Do not recolor, stretch, rotate or outline it, or add shadows or gradients.</li>
              </ul>
              <h3 className="type-h3 mt-10 text-ink">Colors</h3>
              <ul className="mt-5 grid list-none gap-4 p-0 sm:grid-cols-3">
                {COLORS.map((c) => (
                  <li key={c.hex} className="flex items-center gap-3">
                    <span aria-hidden="true" className={cn("size-12 shrink-0 rounded border border-line", c.swatch)} />
                    <span>
                      <span className="block font-semibold text-ink">{c.name}</span>
                      <span className="meta block">{c.hex}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}
