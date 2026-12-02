import { Figure } from "@/components/ui/figure";
import type { Book } from "@/lib/data/books";
import { cn } from "@/lib/cn";
import { CoverDrawing } from "./cover-drawings";

/**
 * The front of a book, filling its parent. Books in print show the real cover scan. Books in development get
 * the lab's own typographic cover, one series style for all of them: night asphalt (in both themes, because
 * it is an object, not page chrome), a paint edge line down the spine side, a line drawing of the subject,
 * the title in sign type. Type is sized in container units, so the cover reads the same at any size.
 * Decorative (aria-hidden): the title is always repeated as real text nearby.
 */
export function BookFront({
  book,
  index = 0,
  sizes = "320px",
  priority,
  className,
}: {
  book: Book;
  /** Position among the series covers, for the fallback drawing. */
  index?: number;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  if (book.cover) {
    return (
      <div aria-hidden="true" className={cn("size-full [&_div]:rounded-none", className)}>
        <Figure
          src={book.cover}
          alt=""
          sizes={sizes}
          priority={priority}
          className="size-full"
          imageClassName="size-full rounded-none border-0 object-cover"
        />
      </div>
    );
  }
  return <SeriesCover book={book} index={index} className={className} />;
}

function titleSize(title: string) {
  if (title.length <= 30) return "text-[13cqw]";
  if (title.length <= 46) return "text-[11.5cqw]";
  return "text-[10cqw]";
}

export function SeriesCover({ book, index = 0, className }: { book: Book; index?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={cn("dark @container relative size-full overflow-hidden bg-surface text-ink", className)}>
      <div className="absolute inset-y-0 left-0 w-[2.6cqw] bg-paint" />
      <div className="absolute left-[10cqw] right-[8cqw] top-[8cqw] flex items-baseline justify-between font-mono text-[4.2cqw] leading-none">
        <span className="text-ink-2">{book.publisher}</span>
        <span className="tabular text-ink">{book.year}</span>
      </div>
      <CoverDrawing slug={book.slug} index={index} className="absolute left-[2.6cqw] right-0 top-[19cqw] h-[60cqw] w-[97.4cqw]" />
      <div className="absolute bottom-[9cqw] left-[10cqw] right-[8cqw]">
        <p className={cn("font-display font-bold leading-[0.94] tracking-[-0.005em] text-ink [text-wrap:balance]", titleSize(book.title))}>
          {book.title}
        </p>
        {book.subtitle ? (
          <p className="mt-[3.4cqw] text-[4.4cqw] leading-[1.3] text-ink-2 [text-wrap:balance]">{book.subtitle}</p>
        ) : null}
        <p className="mt-[6cqw] text-[4.4cqw] font-semibold leading-[1.25] text-ink">{book.authorLine}</p>
      </div>
    </div>
  );
}
