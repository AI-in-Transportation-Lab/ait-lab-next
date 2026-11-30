import type { CSSProperties } from "react";
import type { Book } from "@/lib/data/books";
import { cn } from "@/lib/cn";
import { BookFront } from "./book-cover";
import { bookGeometry, fitSpineTitle, SPINE_AUTHOR_SIZE, spineAuthors, u, type BookGeometry } from "./geometry";

/**
 * The spine of a book, set in the site's sign type. Books in print take their real cover colour (sampled
 * from the scan, in the data); the 2027 series is night asphalt with a paint cap that carries the year.
 * Always night-scoped (`dark`), because a book does not change colour with the page theme.
 */
export function Spine({ book, g }: { book: Book; g: BookGeometry }) {
  const series = book.status !== "published";
  const title = fitSpineTitle(book, g);
  return (
    <div
      aria-hidden="true"
      className={cn("dark flex size-full flex-col items-center overflow-hidden text-ink", series && "bg-surface")}
      style={book.color ? { backgroundColor: book.color } : undefined}
    >
      <div
        className={cn(
          "flex w-full shrink-0 items-center justify-center font-mono font-medium leading-none tabular",
          series ? "bg-paint text-on-paint" : "text-ink-2",
        )}
        style={{ height: u(0.9), fontSize: u(0.2) }}
      >
        {book.year}
      </div>
      <p
        className="min-h-0 flex-1 font-display font-bold leading-[0.98] [writing-mode:vertical-rl]"
        style={{ fontSize: u(title.size), paddingTop: u(0.42) }}
      >
        {title.lines.map((line, i) => (
          <span key={i} className="block whitespace-nowrap">
            {line}
          </span>
        ))}
      </p>
      <p
        className="shrink-0 whitespace-nowrap font-semibold leading-none text-ink-2 [writing-mode:vertical-rl] max-md:hidden"
        style={{ fontSize: u(SPINE_AUTHOR_SIZE), paddingBottom: u(0.4) }}
      >
        {spineAuthors(book)}
      </p>
      <p
        className="flex w-full shrink-0 items-center justify-center border-t border-line font-mono leading-none text-ink-2 max-md:hidden"
        style={{ height: u(0.8), fontSize: u(0.16) }}
      >
        {book.publisher.replace(" Press", "")}
      </p>
    </div>
  );
}

type Pose = "shelf" | "display";

/**
 * A book as a CSS 3D box: the spine faces you (z = 0) and the covers run back from its edges, so the box is
 * as deep as the cover is wide. Pose "shelf" stands spine out and, inside a `group/book` parent, turns out
 * and comes forward on hover or keyboard focus (never under reduced motion). Pose "display" is turned to
 * show the front cover with the spine along its left edge, like a book stood on a table; it draws its own
 * perspective and reserves the space the turned box covers.
 */
export function BookObject({
  book,
  index = 0,
  pose = "shelf",
  sizes,
  priority,
  className,
  style,
}: {
  book: Book;
  /** Position in the 2027 series (spine thickness and fallback drawing). */
  index?: number;
  pose?: Pose;
  sizes?: string;
  priority?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const g = bookGeometry(book, index);
  const box = (
    <div
      className={cn(
        "relative [transform-style:preserve-3d]",
        pose === "shelf" &&
          "transition-transform duration-[700ms] ease-road motion-safe:group-hover/book:[transform:translateZ(calc(var(--u)*1.6))_rotateY(-26deg)] motion-safe:group-has-[:focus-visible]/book:[transform:translateZ(calc(var(--u)*1.6))_rotateY(-26deg)]",
      )}
      style={{
        width: u(g.t),
        height: u(g.h),
        transformOrigin: `50% 50% ${u(-g.d / 2)}`,
        ...(pose === "display" ? { transform: "rotateY(-64deg)" } : null),
      }}
    >
      {/* Back cover, on the left, running back from the spine. */}
      <div
        className="dark absolute left-0 top-0 h-full origin-left bg-surface [transform:rotateY(90deg)]"
        style={{ width: u(g.d), ...(book.color ? { backgroundColor: book.color } : null) }}
      />
      {/* Front cover, on the right. */}
      <div className="absolute top-0 h-full origin-left [transform:rotateY(90deg)]" style={{ left: u(g.t), width: u(g.d) }}>
        <BookFront book={book} index={index} sizes={sizes ?? "320px"} priority={priority} />
        {pose === "shelf" ? (
          <div className="dark absolute inset-0 bg-bg/45 transition-colors duration-[700ms] ease-road group-hover/book:bg-bg/10 group-has-[:focus-visible]/book:bg-bg/10" />
        ) : null}
      </div>
      {/* Spine, facing you. */}
      <div className="absolute inset-0">
        <Spine book={book} g={g} />
        {pose === "shelf" ? (
          // Keyboard focus ring, drawn on the spine face so it turns with the book (an outline on the link
          // would hang flat in front of the turned book). Paint outside, white inside, as the site ring.
          <div
            aria-hidden="true"
            className="dark pointer-events-none absolute inset-0 hidden border-[3px] border-paint group-has-[:focus-visible]/book:block"
          >
            <div className="size-full border-2 border-ink" />
          </div>
        ) : null}
        {pose === "display" ? <div className="dark absolute inset-0 bg-bg/30" /> : null}
      </div>
    </div>
  );

  if (pose === "shelf") return <div className={className} style={style}>{box}</div>;

  // Width the turned box covers on screen: t·cos + d·sin of the turn, plus a little for perspective.
  const a = (64 * Math.PI) / 180;
  const w = g.t * Math.cos(a) + g.d * Math.sin(a);
  return (
    <div
      className={cn("relative [perspective:calc(var(--u)*40)] [perspective-origin:50%_100%]", className)}
      style={{ width: u(w * 1.04), height: u(g.h), ...style }}
    >
      <div className="absolute top-0 [transform-style:preserve-3d]" style={{ left: u((w * 1.04 - g.t) / 2) }}>
        {box}
      </div>
    </div>
  );
}
