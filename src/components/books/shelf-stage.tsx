"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState, type FocusEvent, type PointerEvent, type ReactNode } from "react";

export interface LensBook {
  slug: string;
  title: string;
  subtitle?: string;
  meta: string;
  authors: string;
  status: string;
}

/**
 * The shelf and its lens. Pointing at a spine (mouse or pen) or tabbing to it shows that book's title in big
 * type beside the shelf; leaving the shelf brings back the summary. The lens is a visual echo only
 * (aria-hidden): every spine is a link whose own name carries the same words. Without JS the summary shows.
 */
export function ShelfStage({ books, summary, children }: { books: LensBook[]; summary: ReactNode; children: ReactNode }) {
  const [active, setActive] = useState<number | null>(null);
  const reduce = useReducedMotion();

  const pick = (target: EventTarget | null) => {
    const el = target instanceof Element ? target.closest<HTMLElement>("[data-book]") : null;
    if (el) setActive(Number(el.dataset.book));
  };
  const onPointerOver = (e: PointerEvent) => {
    if (e.pointerType !== "touch") pick(e.target);
  };
  const onBlur = (e: FocusEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setActive(null);
  };

  const book = active === null ? null : books[active];

  return (
    <div className="grid gap-x-10 gap-y-10 lg:grid-cols-12 lg:items-end">
      <div aria-hidden={book ? true : undefined} className="relative lg:col-span-5 lg:min-h-[calc(var(--u)*10)] lg:pb-[calc(var(--u)*0.6)]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={book?.slug ?? "summary"}
            initial={{ opacity: 0, y: reduce ? 0 : 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduce ? 0 : -6 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="flex h-full flex-col justify-end lg:absolute lg:inset-x-0 lg:bottom-[calc(var(--u)*0.6)]"
          >
            {book ? (
              <div>
                <p className="meta">{book.meta}</p>
                <p className="mt-4 type-h2 max-w-[14ch] text-ink [text-wrap:balance]">{book.title}</p>
                {book.subtitle ? <p className="mt-4 type-lead max-w-[34ch]">{book.subtitle}</p> : null}
                <p className="mt-6 text-body font-medium text-ink-2">{book.authors}</p>
                <p className="mt-1 text-small text-paint-ink">{book.status}</p>
              </div>
            ) : (
              summary
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <div
        className="lg:col-span-7"
        onPointerOver={onPointerOver}
        onPointerLeave={() => setActive(null)}
        onFocus={(e) => pick(e.target)}
        onBlur={onBlur}
      >
        {children}
      </div>
    </div>
  );
}
