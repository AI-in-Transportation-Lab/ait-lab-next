import type { ReactNode } from "react";
import type { Book } from "@/lib/data/books";
import { BookObject } from "./book-object";
import { ShelfStage, type LensBook } from "./shelf-stage";

export const statusLine = (b: Book) => (b.status === "published" ? "In print" : (b.statusNote ?? "In development"));

/**
 * All the books standing spine out on one shelf, oldest on the left. Each spine is a link to the book's entry
 * further down the page (`#slug`), so the shelf doubles as the page's table of contents. One perspective for
 * the whole shelf, so books left of centre show a sliver of their front cover and books right of it a
 * sliver of the back, as on a real shelf seen from the middle.
 */
export function Shelf({ books, summary }: { books: Book[]; summary: ReactNode }) {
  let series = 0;
  const items = books.map((b) => ({ book: b, index: b.status === "published" ? 0 : series++ }));
  const lens: LensBook[] = books.map((b) => ({
    slug: b.slug,
    title: b.title,
    subtitle: b.subtitle,
    meta: `${b.year}, ${b.publisher}`,
    authors: `${b.editors ? "Edited by " : ""}${b.authorLine}`,
    status: statusLine(b),
  }));

  return (
    <div className="[--u:27px] sm:[--u:32px] md:[--u:36px] lg:[--u:38px] xl:[--u:41px]">
      <ShelfStage books={lens} summary={summary}>
        <nav aria-label="Bookshelf">
          <ul className="flex items-end justify-center gap-[calc(var(--u)*0.1)] [perspective-origin:50%_15%] [perspective:calc(var(--u)*44)] lg:justify-start lg:pl-[calc(var(--u)*1.5)]">
            {items.map(({ book, index }, i) => (
              <li key={book.slug} data-book={i} className="group/book relative [transform-style:preserve-3d] motion-safe:hover:z-10 motion-safe:has-[:focus-visible]:z-10">
                <a href={`#${book.slug}`} className="block [transform-style:preserve-3d] focus-visible:shadow-none focus-visible:outline-none">
                  <span className="sr-only">{`${book.fullTitle}. ${book.year}, ${book.publisher}. ${statusLine(book)}.`}</span>
                  <BookObject book={book} index={index} className="[transform-style:preserve-3d]" />
                </a>
              </li>
            ))}
          </ul>
          {/* The shelf board: a top edge and a front lip, in surface steps. */}
          <div aria-hidden="true" className="relative z-20 border-t-2 border-line-strong">
            <div className="h-[calc(var(--u)*0.6)] border-b border-line bg-surface" />
          </div>
        </nav>
      </ShelfStage>
    </div>
  );
}
