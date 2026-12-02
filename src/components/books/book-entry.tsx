import { ArrowUpRight, GithubLogo } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import type { Book } from "@/lib/data/books";
import { cn } from "@/lib/cn";
import { BookObject } from "./book-object";
import { statusLine } from "./shelf";

/** "9780367436704" to "978-0-367-43670-4": the Taylor and Francis registrant pattern both books use. */
function formatIsbn(isbn: string) {
  const m = /^(978)([01])(\d{3})(\d{5})(\d)$/.exec(isbn);
  return m ? m.slice(1).join("-") : isbn;
}

function Facts({ book }: { book: Book }) {
  const rows: [string, string][] = [
    ["Published", `${book.year}, ${book.publisher}, ${book.place}`],
    ...(book.isbn ? ([["ISBN", formatIsbn(book.isbn)]] as [string, string][]) : []),
  ];
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 border-t border-line pt-5">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-small text-ink-3">{k}</dt>
          <dd className="font-mono text-small text-ink-2 tabular">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * One book in print. The book stands as an object (the 3D display pose: real cover, spine along its edge)
 * beside a display title, the authors, two or three sentences of the publisher's description, the facts and
 * the links. `flip` puts the book on the right, so consecutive entries alternate.
 */
export function BookEntry({ book, flip, priority }: { book: Book; flip?: boolean; priority?: boolean }) {
  const titleId = `book-${book.slug}`;
  return (
    <article id={book.slug} aria-labelledby={titleId} className="scroll-mt-24 border-t border-line py-14 first-of-type:border-t-0 first-of-type:pt-0 md:py-20 md:first-of-type:pt-0">
      <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-x-12 gap-y-10 lg:grid-cols-12">
        <div
          className={cn(
            "flex justify-center [--u:26px] sm:[--u:32px] lg:col-span-5 lg:[--u:38px] xl:[--u:44px]",
            flip && "lg:order-2 lg:col-start-8",
          )}
        >
          <div className="border-b-2 border-line-strong px-[calc(var(--u)*0.8)]">
            <BookObject
              book={book}
              pose="display"
              priority={priority}
              sizes="(min-width: 1280px) 300px, (min-width: 1024px) 260px, 220px"
            />
          </div>
        </div>
        <div className={cn("flex min-w-0 flex-col lg:col-span-7", flip && "lg:order-1 lg:col-start-1")}>
          <p className="text-small font-medium text-paint-ink">
            {book.editors ? `${statusLine(book)}, edited volume` : statusLine(book)}
          </p>
          <h3 id={titleId} className="type-h2 mt-4 max-w-[16ch] text-ink">
            {book.title}
          </h3>
          {book.subtitle ? <p className="mt-4 type-h3 max-w-[30ch] text-ink-2">{book.subtitle}</p> : null}
          <p className="mt-6 text-body font-semibold text-ink">
            {book.editors ? "Edited by " : ""}
            {book.authorLine}
          </p>
          {book.summary ? <p className="mt-5 max-w-[58ch] type-lead">{book.summary}</p> : null}
          <div className="mt-8 max-w-[36rem]">
            <Facts book={book} />
          </div>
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
      </div>
    </article>
  );
}
