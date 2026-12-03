import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { NewTabNote } from "@/components/ui/new-tab-note";
import { cn } from "@/lib/cn";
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
      <h3 className="clamp-fit-3 mt-3 text-[1.0625rem] font-semibold leading-snug text-ink">{pub.title}</h3>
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
        {/* Journal articles show citations and the journal's impact factor side by side; other papers have no
            impact factor, so citations take the full row instead of leaving an empty half. */}
        <dl className={cn("grid border-y border-line", showImpact && "grid-cols-2")}>
          <div className="py-3 pr-3">
            <dt className="text-meta text-ink-3">Citations</dt>
            <dd className="mt-1 font-display text-[1.75rem] font-semibold leading-none tabular text-ink">
              {pub.citations ? pub.citations.toLocaleString("en-US") : <NotAvailable label={pub.citations === 0 ? "Not yet cited" : "Not counted"} />}
            </dd>
          </div>
          {showImpact ? (
            <div className="border-l border-line py-3 pl-4">
              <dt className="text-meta text-ink-3">Impact factor</dt>
              <dd className="mt-1 font-display text-[1.75rem] font-semibold leading-none tabular text-ink">
                {pub.impactFactor !== undefined ? pub.impactFactor.toFixed(1) : <NotAvailable label="No impact factor" />}
              </dd>
            </div>
          ) : null}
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
 * Open access mark pinned to the cover's top-left corner, like the project shield on tool cards: the standard
 * open access symbol on a small solid plate. "Open access" is its tooltip and accessible name. It opens the free copy.
 */
function OpenAccessBadge({ href, title }: { href: string; title: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title="Open access: free to read"
      className="group/oa relative z-10 -m-1 flex size-11 items-center justify-center rounded active:translate-y-px"
    >
      {/* 36px plate inside a 44px touch target. */}
      <span className="flex size-9 items-center justify-center rounded border border-line bg-bg text-paint-ink transition-colors duration-150 ease-road group-hover/oa:border-line-strong group-hover/oa:bg-raised">
        <OpenAccessIcon className="h-5 w-auto" />
      </span>
      <span className="sr-only">Open access: free copy of {title}</span>
      <NewTabNote />
    </a>
  );
}

/**
 * The open access symbol (the PLOS open padlock, public domain): a round lock body with a keyhole dot and a tall
 * shackle that stands open on the right. Drawn in the accent colour rather than its usual orange, since the site
 * has one accent.
 */
function OpenAccessIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 100" aria-hidden="true" className={className} fill="none" stroke="currentColor">
      <path d="M17 58V30a15 15 0 0 1 30 0v8" strokeWidth={11} />
      <circle cx={32} cy={70} r={20} strokeWidth={11} />
      <circle cx={32} cy={70} r={6} fill="currentColor" stroke="none" />
    </svg>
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
