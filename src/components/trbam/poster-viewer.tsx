"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { DownloadSimple, FrameCorners, MagnifyingGlassMinus, MagnifyingGlassPlus, X } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import type { TrbamPoster } from "@/lib/data/trbam";

const iconBtn =
  "inline-flex size-11 shrink-0 items-center justify-center rounded border border-line-strong bg-raised text-ink " +
  "transition-colors duration-150 ease-road hover:border-ink hover:bg-surface active:translate-y-px";

/** "1.2 MB", "780 KB". */
export function fileSize(bytes: number) {
  return bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

/**
 * "View poster" and "Download PDF" for one schedule row. The viewer is a native modal dialog (focus trap, Escape,
 * inert page) like the news photo viewer: the poster fits the screen, and Zoom (or a click on the poster) shows it
 * at full width to pan around. Focus returns to the button on close.
 */
export function PosterActions({ poster, title, id }: { poster: TrbamPoster; title: string; id: string }) {
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const size = fileSize(poster.bytes);
  const headingId = `poster-${id}`;

  useEffect(() => {
    const d = dialogRef.current;
    if (open && d && !d.open) {
      d.showModal();
      document.body.style.overflow = "hidden";
    }
  }, [open]);

  useEffect(() => () => void (document.body.style.overflow = ""), []);

  function onClose() {
    document.body.style.overflow = "";
    setOpen(false);
    setZoom(false);
    triggerRef.current?.focus();
  }

  return (
    <>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-10 items-center gap-2 rounded border-2 border-line-strong px-3 text-small font-semibold text-ink transition-colors duration-150 ease-road hover:border-ink hover:bg-surface active:translate-y-px"
        >
          <FrameCorners size={18} aria-hidden="true" />
          View poster<span className="sr-only">: {title}</span>
        </button>
        <a
          href={poster.pdf}
          className="inline-flex min-h-10 items-center gap-2 rounded border-2 border-line-strong px-3 text-small font-semibold text-ink transition-colors duration-150 ease-road hover:border-ink hover:bg-surface active:translate-y-px"
        >
          <DownloadSimple size={18} aria-hidden="true" />
          Download PDF
          <span className="font-mono text-meta font-normal text-ink-3">{size}</span>
          <span className="sr-only">: {title}</span>
        </a>
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby={headingId}
        onClose={onClose}
        onClick={(e) => {
          if (e.target === dialogRef.current) dialogRef.current?.close();
        }}
        className="m-auto h-dvh max-h-none w-screen max-w-none border-0 bg-transparent p-0 text-ink backdrop:bg-bg/95"
      >
        {open ? (
          <div className="mx-auto flex h-full max-w-[1600px] flex-col gap-3 p-3 sm:p-6">
            <div className="flex items-center gap-3 rounded bg-raised px-4 py-2">
              <div className="min-w-0 flex-1">
                <p id={headingId} className="truncate text-small font-semibold text-ink" title={title}>
                  {title}
                </p>
                <p className="meta">Paper {id}</p>
              </div>
              <button
                type="button"
                className={iconBtn}
                onClick={() => setZoom((z) => !z)}
                aria-pressed={zoom}
                aria-label={zoom ? "Fit the poster to the screen" : "Zoom in to full size"}
              >
                {zoom ? <MagnifyingGlassMinus size={20} aria-hidden="true" /> : <MagnifyingGlassPlus size={20} aria-hidden="true" />}
              </button>
              <Button
                href={poster.pdf}
                variant="primary"
                className="min-h-11 px-4 text-small max-sm:hidden"
                iconStart={<DownloadSimple size={18} weight="bold" aria-hidden="true" />}
              >
                {`Download PDF, ${size}`}
              </Button>
              <a href={poster.pdf} className={`${iconBtn} sm:hidden`} aria-label={`Download PDF, ${size}`}>
                <DownloadSimple size={20} aria-hidden="true" />
              </a>
              <button type="button" className={iconBtn} onClick={() => dialogRef.current?.close()} aria-label="Close poster viewer">
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className={zoom ? "min-h-0 flex-1 overflow-auto rounded" : "relative flex min-h-0 flex-1 items-center justify-center"}>
              <Image
                src={poster.image}
                alt={`Poster: ${title}`}
                width={poster.width}
                height={poster.height}
                sizes="(min-width: 1600px) 1550px, 100vw"
                // At full size, load the 2400px preview as it is instead of an upscaled copy.
                unoptimized={zoom}
                loading="eager"
                onClick={() => setZoom((z) => !z)}
                className={
                  zoom
                    ? "block h-auto w-[2400px] max-w-none cursor-zoom-out rounded"
                    : "max-h-full w-auto max-w-full cursor-zoom-in rounded object-contain"
                }
              />
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
