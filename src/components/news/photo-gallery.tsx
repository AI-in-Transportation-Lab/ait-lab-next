"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "@phosphor-icons/react/dist/ssr";

export type GalleryPhoto = { src: string; width: number; height: number; alt: string };

const iconBtn =
  "inline-flex size-11 items-center justify-center rounded border border-line-strong bg-raised text-ink " +
  "transition-colors duration-150 ease-road hover:border-ink hover:bg-surface active:translate-y-px";

/**
 * Thumbnail grid that opens a native modal dialog. showModal() gives the focus trap, Escape and
 * inert background. We add arrow keys, a counter, and return focus to the thumbnail on close.
 */
export function PhotoGallery({ photos, labelledBy }: { photos: GalleryPhoto[]; labelledBy: string }) {
  const [index, setIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggers = useRef<(HTMLButtonElement | null)[]>([]);
  const lastOpened = useRef(0);
  const total = photos.length;

  const open = (i: number) => {
    lastOpened.current = i;
    setIndex(i);
  };

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (index !== null && !d.open) {
      d.showModal();
      document.body.style.overflow = "hidden";
    }
  }, [index]);

  useEffect(() => () => void (document.body.style.overflow = ""), []);

  const step = useCallback(
    (dir: 1 | -1) => setIndex((i) => (i === null ? i : (i + dir + total) % total)),
    [total],
  );

  function onClose() {
    document.body.style.overflow = "";
    setIndex(null);
    triggers.current[lastOpened.current]?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLDialogElement>) {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      step(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1);
    }
  }

  const current = index === null ? null : photos[index];

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {photos.map((p, i) => (
          <li key={p.src}>
            <button
              type="button"
              ref={(el) => {
                triggers.current[i] = el;
              }}
              onClick={() => open(i)}
              aria-label={`Open photo ${i + 1} of ${total}: ${p.alt}`}
              className="group relative block aspect-[4/3] w-full overflow-hidden rounded border border-line bg-surface p-0 transition-colors duration-150 ease-road hover:border-line-strong active:translate-y-px"
            >
              <Image
                src={p.src}
                alt=""
                width={p.width}
                height={p.height}
                sizes="(min-width: 1440px) 440px, (min-width: 640px) 33vw, 46vw"
                loading={i === 0 ? "eager" : "lazy"}
                className="size-full object-cover transition-transform duration-500 ease-road group-hover:scale-[1.03] motion-reduce:transition-none"
              />
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        aria-labelledby={labelledBy}
        onClose={onClose}
        onKeyDown={onKeyDown}
        onClick={(e) => {
          if (e.target === dialogRef.current) dialogRef.current?.close();
        }}
        className="m-auto h-dvh max-h-none w-screen max-w-none border-0 bg-transparent p-0 text-ink backdrop:bg-bg/95"
      >
        {current ? (
          <div
            className="mx-auto flex h-full max-w-[1200px] flex-col gap-3 p-3 sm:p-6"
            onClick={(e) => {
              if (e.target === e.currentTarget) dialogRef.current?.close();
            }}
          >
            <div className="flex items-center justify-between gap-4 rounded bg-raised px-4 py-2 text-ink">
              <p className="font-mono text-small tabular" aria-live="polite">
                {(index ?? 0) + 1} of {total}
              </p>
              <button type="button" className={iconBtn} onClick={() => dialogRef.current?.close()} aria-label="Close photo viewer">
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="relative flex min-h-0 flex-1 items-center justify-center">
              <Image
                key={current.src}
                src={current.src}
                alt={current.alt}
                width={current.width}
                height={current.height}
                sizes="100vw"
                loading="eager"
                className="max-h-full w-auto max-w-full rounded object-contain"
              />
            </div>
            <div className="flex items-center justify-between gap-4 rounded bg-raised px-4 py-2">
              <button type="button" className={iconBtn} onClick={() => step(-1)} aria-label="Previous photo">
                <ArrowLeft size={20} weight="bold" aria-hidden="true" />
              </button>
              <p className="min-w-0 flex-1 text-center text-small text-ink-2">{current.alt}</p>
              <button type="button" className={iconBtn} onClick={() => step(1)} aria-label="Next photo">
                <ArrowRight size={20} weight="bold" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
