import { ArrowUpRight, GithubLogo } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Figure } from "@/components/ui/figure";
import type { Book } from "@/lib/data/books";

/**
 * One published book, media-led like ThesisEntry: the front cover (4 of 12 columns), year and publisher in
 * mono, a display title, authors, the publisher's description and the store and code links.
 */
export function BookEntry({ book, priority }: { book: Book; priority?: boolean }) {
  return (
    <article
      id={book.slug}
      aria-labelledby={`book-${book.slug}`}
      className="grid scroll-mt-24 grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-8 border-t border-line py-12 first:border-t-0 first:pt-0 md:py-16 md:first:pt-0 lg:grid-cols-12 lg:items-center"
    >
      <div className="max-w-[22rem] lg:col-span-4 lg:max-w-none">
        {book.cover ? (
          <Figure
            src={book.cover}
            width={book.coverSize?.width}
            height={book.coverSize?.height}
            alt={`Front cover of ${book.title}`}
            sizes="(min-width: 1440px) 440px, (min-width: 1024px) 30vw, 22rem"
            priority={priority}
          />
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col lg:col-span-8">
        <p className="meta">
          {book.year}, {book.publisher}, {book.place}
        </p>
        <h3 id={`book-${book.slug}`} className="type-h2-md mt-4 max-w-[24ch] text-ink">
          {book.title}
        </h3>
        {book.subtitle ? <p className="mt-3 type-h3 max-w-[32ch] text-ink-2">{book.subtitle}</p> : null}
        <p className="mt-5 text-body font-medium text-ink-2">
          {book.editors ? "Edited by " : ""}
          {book.authorLine}
        </p>
        {book.description ? <p className="mt-5 max-w-[62ch] text-body text-ink-2">{book.description}</p> : null}
        <div className="mt-8 flex flex-wrap gap-3">
          {book.href && book.store ? (
            <Button
              href={book.href}
              iconEnd={<ArrowUpRight size={18} weight="bold" aria-hidden="true" />}
              aria-label={`${book.title} at ${book.store}`}
            >
              {`View at ${book.store}`}
            </Button>
          ) : null}
          {book.code ? (
            <Button
              href={book.code}
              variant="secondary"
              iconStart={<GithubLogo size={20} aria-hidden="true" />}
              aria-label={`Code and data for ${book.title} on GitHub`}
            >
              Code and data
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
