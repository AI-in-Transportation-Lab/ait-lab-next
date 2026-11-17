"use client";

import { useEffect, useRef, useState } from "react";
import { Play } from "@phosphor-icons/react/dist/ssr";

/**
 * Lite YouTube embed. Shows the video thumbnail and a play button. The youtube-nocookie iframe
 * is created only after a click, so the page loads no video player until the reader asks for it.
 */
export function YouTube({ id, title = "Video summary of this paper" }: { id: string; title?: string }) {
  const [active, setActive] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  // The play button is replaced by the iframe, so move focus to the player instead of dropping it on the body.
  useEffect(() => {
    if (active) frame.current?.focus();
  }, [active]);
  return (
    <div className="relative my-8 aspect-video w-full max-w-[72ch] overflow-hidden rounded border border-line bg-surface">
      {active ? (
        <iframe
          ref={frame}
          className="absolute inset-0 size-full"
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <button
          type="button"
          onClick={() => setActive(true)}
          aria-label={`Play video: ${title}`}
          className="group absolute inset-0 size-full cursor-pointer"
        >
          {/* Plain img on purpose: a remote YouTube thumbnail, with fixed width and height. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
            alt=""
            width={480}
            height={360}
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
          <span className="absolute left-4 top-1/2 flex size-14 -translate-y-1/2 items-center justify-center rounded bg-paint text-on-paint transition-colors duration-150 ease-road group-hover:bg-ink group-hover:text-bg group-active:translate-y-[calc(-50%+1px)] sm:left-6">
            <Play size={28} weight="fill" aria-hidden="true" />
          </span>
          <span className="absolute bottom-0 left-0 right-0 bg-surface px-4 py-2 text-left text-small text-ink">
            Play the video. It loads from YouTube when you press play.
          </span>
        </button>
      )}
    </div>
  );
}
