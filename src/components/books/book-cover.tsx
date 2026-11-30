import { Centerline } from "@/components/ui/centerline";
import type { Book } from "@/lib/data/books";
import { cn } from "@/lib/cn";

/**
 * Stand-in cover for a book that has no published cover yet: publisher and year at the top, the title in
 * display type at the bottom over a yellow centerline. Fills its parent (use inside a fixed-aspect box).
 * Decorative: the title is repeated as real text next to it.
 */
export function BookCover({ book, className }: { book: Book; className?: string }) {
  return (
    <div aria-hidden="true" className={cn("flex size-full flex-col justify-between bg-bg p-6 sm:p-7", className)}>
      <p className="meta">
        {book.publisher}, {book.year}
      </p>
      <div>
        <p className="font-display text-[1.75rem] font-bold leading-[1.02] text-ink [text-wrap:balance] sm:text-[2rem]">
          {book.title}
        </p>
        <Centerline tone="paint" className="mt-5" />
        <p className="mt-4 text-small text-ink-2">{book.authorLine}</p>
      </div>
    </div>
  );
}
