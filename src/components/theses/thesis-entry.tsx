import { DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Figure } from "@/components/ui/figure";
import type { Thesis } from "@/lib/data/theses";
import { publicFileSize } from "./file-size";

function fileDetail(format: string, url: string) {
  const size = publicFileSize(url);
  return `${format.toUpperCase()}${size ? `, ${size}` : ""}`;
}

function fileLabel(name: string, format: string, url: string) {
  return `${name} (${fileDetail(format, url)})`;
}

/**
 * One thesis or dissertation: a large cover (5 of 12 columns), degree and term in mono, a display title,
 * the author and the downloads. Reference layout for list pages with media.
 */
export function ThesisEntry({ thesis, priority }: { thesis: Thesis; priority?: boolean }) {
  const kindLabel = thesis.kind === "dissertation" ? "dissertation" : "thesis";
  return (
    <article
      aria-labelledby={`thesis-${thesis.slug}`}
      className="grid gap-x-12 gap-y-8 border-t border-line py-12 first:border-t-0 first:pt-0 md:py-16 md:first:pt-0 lg:grid-cols-12 lg:items-center"
    >
      <div className="lg:col-span-5">
        <Figure
          src={thesis.image}
          width={thesis.imageWidth}
          height={thesis.imageHeight}
          alt={`Title slide of ${thesis.author}’s ${kindLabel}`}
          sizes="(min-width: 1440px) 560px, (min-width: 1024px) 40vw, 100vw"
          priority={priority}
        />
      </div>
      <div className="flex min-w-0 flex-col lg:col-span-7">
        <p className="meta">
          {thesis.degree} {kindLabel}, {thesis.termLabel}
        </p>
        <h2 id={`thesis-${thesis.slug}`} className="type-h2-md mt-4 max-w-[26ch] text-ink">
          {thesis.title}
        </h2>
        <p className="mt-5 text-body font-medium text-ink-2">{thesis.author}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button
            href={thesis.documentUrl}
            iconStart={<DownloadSimple size={20} weight="bold" aria-hidden="true" />}
            aria-label={`Download ${kindLabel} by ${thesis.author} (${fileDetail(thesis.documentFormat, thesis.documentUrl)})`}
          >
            {fileLabel(thesis.kind === "dissertation" ? "Dissertation" : "Thesis", thesis.documentFormat, thesis.documentUrl)}
          </Button>
          {thesis.slidesUrl && thesis.slidesFormat ? (
            <Button
              href={thesis.slidesUrl}
              variant="secondary"
              iconStart={<DownloadSimple size={20} weight="bold" aria-hidden="true" />}
              aria-label={`Download defense slides by ${thesis.author} (${fileDetail(thesis.slidesFormat, thesis.slidesUrl)})`}
            >
              {fileLabel("Defense slides", thesis.slidesFormat, thesis.slidesUrl)}
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
