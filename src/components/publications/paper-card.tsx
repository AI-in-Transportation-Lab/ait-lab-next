import { ArrowUpRight, LockSimpleOpen } from "@phosphor-icons/react/dist/ssr";
import { NewTabNote } from "@/components/ui/new-tab-note";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PaperCover } from "./paper-cover";
import { TYPE_LABEL, type PublicationRow } from "./filters";

/**
 * One paper as a card, read top to bottom:
 * 1. its typeset title page on a coloured stage (also a link to the paper, skipped by the keyboard since the button
 *    below goes there too), with an "Open access" badge in the corner that opens the free copy,
 * 2. what it is: type and year,
 * 3. the title, authors and venue,
 * 4. the numbers, each with its label: citations, and the journal impact factor for journal articles,
 * 5. one action: "Read the paper".
 * No hooks, so the server fallback and the client grid render the same thing.
 */
export function PaperCard({ pub, as = "li" }: { pub: PublicationRow; as?: "li" | "div" }) {
  const showImpact = pub.type === "journal";
  return (
    <Card
      as={as}
      media={
        <div className="relative">
          <PaperCover paper={pub} badge={pub.oaUrl ? <OpenAccessBadge href={pub.oaUrl} title={pub.title} /> : null} />
          <a
            href={pub.url}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={-1}
            aria-hidden="true"
            className="absolute inset-0"
          />
        </div>
      }
    >
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-ink-2">
        <span className="font-medium text-ink">{TYPE_LABEL[pub.type]}</span>
        {pub.year ? <span className="font-mono tabular">{pub.year}</span> : null}
      </p>
      <h3 className="clamp-3 mt-3 text-[1.0625rem] font-semibold leading-snug text-ink">{pub.title}</h3>
      {pub.authors ? (
        <p title={pub.authors} className="clamp-fit-2 mt-2 text-small text-ink-2">
          {pub.authors}
        </p>
      ) : null}
      {pub.venue ? (
        <p className="clamp-fit-2 mt-1.5 text-small text-ink-3">
          <span className="sr-only">Published in </span>
          {pub.venue}
        </p>
      ) : null}

      <div className="mt-auto pt-5">
        <dl className="grid grid-cols-2 border-y border-line">
          <div className="py-3 pr-3">
            <dt className="text-meta text-ink-3">Citations</dt>
            <dd className="mt-1 font-display text-[1.75rem] font-semibold leading-none tabular text-ink">
              {pub.citations !== undefined ? pub.citations.toLocaleString("en-US") : <NotAvailable />}
            </dd>
          </div>
          {/* Impact factors belong to journals; for other papers the slot stays empty so the rows line up. */}
          <div className="border-l border-line py-3 pl-4">
            {showImpact ? (
              <>
                <dt className="text-meta text-ink-3">Impact factor</dt>
                <dd className="mt-1 font-display text-[1.75rem] font-semibold leading-none tabular text-ink">
                  {pub.impactFactor !== undefined ? pub.impactFactor.toFixed(1) : <NotAvailable label="Not listed" />}
                </dd>
              </>
            ) : null}
          </div>
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button href={pub.url} variant="secondary" iconEnd={<ArrowUpRight size={18} weight="bold" aria-hidden="true" />}>
            Read the paper<span className="sr-only">: {pub.title}</span>
          </Button>
        </div>
      </div>
    </Card>
  );
}

/**
 * "Open access" pinned to the cover, like the project shield on tool cards: a yellow pill that opens the free
 * copy (open access PDF or page). Sits above the cover link.
 */
function OpenAccessBadge({ href, title }: { href: string; title: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title="Free to read: open access copy"
      className="relative z-10 inline-flex min-h-8 items-center gap-1.5 rounded-full bg-paint px-3 text-[13px] font-semibold text-on-paint transition-colors duration-150 ease-road hover:bg-paint-hover active:translate-y-px"
    >
      <LockSimpleOpen size={14} weight="bold" aria-hidden="true" />
      Open access
      <span className="sr-only">: free copy of {title}</span>
      <NewTabNote />
    </a>
  );
}

function NotAvailable({ label = "Not available" }: { label?: string }) {
  return <span className="font-sans text-small font-medium text-ink-3">{label}</span>;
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
