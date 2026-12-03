import { Card, CardFooter, CardLink } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { PaperCover } from "./paper-cover";
import { TYPE_LABEL, type PublicationRow } from "./filters";

/**
 * One paper as a card: a drawn cover, type and year, the title (the whole card links to the paper), authors,
 * venue, then citations, impact factor and a free-to-read link pinned to the bottom so cards in a row line up.
 * No hooks, so the server fallback and the client grid render the same thing.
 */
export function PaperCard({ pub, as = "li" }: { pub: PublicationRow; as?: "li" | "div" }) {
  return (
    <Card as={as} interactive media={<PaperCover id={pub.id} area={pub.areas[0]} />}>
      <p className="meta">{[TYPE_LABEL[pub.type], pub.year || null].filter(Boolean).join(" · ")}</p>
      <h3 className="clamp-3 mt-2 text-body font-semibold leading-snug text-ink">
        <CardLink href={pub.url}>{pub.title}</CardLink>
      </h3>
      {pub.authors ? (
        <p title={pub.authors} className="clamp-fit-2 mt-2 text-small text-ink-2">
          {pub.authors}
        </p>
      ) : null}
      {pub.venue ? <p className="clamp-fit-2 mt-2 text-small text-ink-3">{pub.venue}</p> : null}
      <PaperFacts pub={pub} />
    </Card>
  );
}

/** Citations, impact factor and the free link. Missing numbers are left out, not shown as a dash. */
export function PaperFacts({ pub, className }: { pub: PublicationRow; className?: string }) {
  return (
    <CardFooter className={className}>
      {pub.citations !== undefined ? (
        <span className="text-small text-ink-2">
          <span className="font-mono tabular text-ink">{pub.citations.toLocaleString("en-US")}</span>{" "}
          {pub.citations === 1 ? "citation" : "citations"}
        </span>
      ) : null}
      {pub.impactFactor !== undefined ? (
        <span className="text-small text-ink-2">
          Impact factor <span className="font-mono tabular text-ink">{pub.impactFactor}</span>
        </span>
      ) : null}
      {pub.oaUrl ? (
        <TextLink href={pub.oaUrl} className="relative z-10 text-small font-medium">
          Free to read<span className="sr-only">: {pub.title}</span>
        </TextLink>
      ) : null}
    </CardFooter>
  );
}

export function PaperGrid({ items, label }: { items: PublicationRow[]; label: string }) {
  return (
    <ol aria-label={label} className="m-0 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {items.map((p) => (
        <PaperCard key={p.id} pub={p} />
      ))}
    </ol>
  );
}
