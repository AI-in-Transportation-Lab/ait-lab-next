import type { Book } from "@/lib/data/books";
import { BookObject } from "./book-object";

/**
 * One book in development: the series cover standing as an object, then the title, subtitle, authors and
 * the contract stage. A row (book left, words right) on phones, a column from `sm` up.
 */
export function UpcomingEntry({ book, index }: { book: Book; index: number }) {
  const titleId = `book-${book.slug}`;
  return (
    <article
      id={book.slug}
      aria-labelledby={titleId}
      className="grid scroll-mt-24 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-5 sm:flex sm:flex-col"
    >
      <div className="flex justify-center border-b-2 border-line-strong px-[calc(var(--u)*0.5)] [--u:15px] sm:w-full sm:[--u:26px] lg:[--u:27px] xl:[--u:32px]">
        <BookObject book={book} index={index} pose="display" sizes="(min-width: 640px) 240px, 140px" />
      </div>
      <div className="min-w-0 sm:mt-7">
        <p className="meta">
          {book.year}, {book.publisher}
        </p>
        <h3 id={titleId} className="type-card mt-3 text-ink [text-wrap:balance]">
          {book.title}
        </h3>
        {book.subtitle ? <p className="mt-2 text-small text-ink-2 [text-wrap:balance]">{book.subtitle}</p> : null}
        <p className="mt-4 text-small font-semibold text-ink">{book.authorLine}</p>
        <p className="mt-1 text-small text-paint-ink">{book.statusNote}</p>
      </div>
    </article>
  );
}
