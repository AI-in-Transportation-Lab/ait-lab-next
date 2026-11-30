"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Pause,
  Play,
} from "@phosphor-icons/react/dist/ssr";
import { RouteShield } from "@/components/ui/route-shield";
import { MessageBoardLazy } from "./lazy";

export type SignalArea = {
  slug: string;
  name: string;
  /** Projects tagged with this area. */
  count: number;
  /** Up to three numbered projects in this area, ongoing first. */
  shields: { slug: string; number: string; band: string }[];
};

const HOLD = 4800; // ms each area stays up while the board cycles
const SWIPE = 36; // px of horizontal drag that steps the board

/** Cancels one click outright. */
function swallow(e: MouseEvent) {
  e.preventDefault();
  e.stopPropagation();
}

const REDUCE = "(prefers-reduced-motion: reduce)";
const subscribeReduce = (cb: () => void) => {
  const m = window.matchMedia(REDUCE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

const ctl =
  "inline-flex size-11 shrink-0 items-center justify-center rounded border-2 border-sign-ink text-sign-ink " +
  "transition-[background-color,color,transform] duration-150 ease-road hover:bg-sign-ink hover:text-sign active:translate-y-px";

/**
 * The changeable message board on the gantry's second sign. It cycles through the research areas, and the
 * reader can step it with the buttons, the arrow keys on the board, or a sideways drag or swipe on it.
 * The board itself links to the area on /research. Cycling pauses on hover and focus, stops for good once
 * the reader steps it, never runs under reduced motion, and has a pause button (WCAG 2.2.2).
 * Server rendered with the first area, so the link and its text work without JavaScript.
 */
export function SignalBoard({ areas }: { areas: SignalArea[] }) {
  const n = areas.length;
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [playing, setPlaying] = useState(true);
  const [announce, setAnnounce] = useState(false);
  // Reduced motion: no cycling and no pause button. False on the server, so the first paint matches.
  const still = useSyncExternalStore(
    subscribeReduce,
    () => window.matchMedia(REDUCE).matches,
    () => false,
  );
  const root = useRef<HTMLDivElement>(null);
  const hold = useRef(false); // hover or focus inside
  const drag = useRef({ id: -1, x: 0, y: 0, moved: false });

  const step = useCallback(
    (d: 1 | -1, byUser: boolean) => {
      setDir(d);
      setIndex((i) => (i + d + n) % n);
      if (byUser) {
        setPlaying(false);
        setAnnounce(true);
      }
    },
    [n],
  );

  // Auto-advance while on screen, the tab is visible, nothing holds it and motion is allowed.
  const cycling = playing && !still && n > 1;
  useEffect(() => {
    const el = root.current;
    if (!el || !cycling) return;
    let onScreen = false;
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
    });
    io.observe(el);
    const timer = window.setInterval(() => {
      if (onScreen && !document.hidden && !hold.current) step(1, false);
    }, HOLD);
    return () => {
      io.disconnect();
      window.clearInterval(timer);
    };
  }, [cycling, step]);

  const area = areas[index]!;

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      step(1, true);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1, true);
    }
  };

  const onDown = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0) return;
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      moved: false,
    };
  };
  const onMove = (e: PointerEvent) => {
    const d = drag.current;
    if (d.id !== e.pointerId || d.moved) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(e.clientY - d.y)) {
      d.moved = true;
      step(dx < 0 ? 1 : -1, true);
      // The click that ends a drag must not follow the board's link. Catch it at the window in the capture
      // phase, before any document-level click listener (the loading sign) sees it.
      window.addEventListener("click", swallow, { capture: true, once: true });
    }
  };
  const onUp = (e: PointerEvent) => {
    if (drag.current.id !== e.pointerId) return;
    drag.current.id = -1;
    // No click follows a cancelled or touch drag; drop the catcher once this gesture is over.
    if (drag.current.moved)
      window.setTimeout(
        () => window.removeEventListener("click", swallow, { capture: true }),
        60,
      );
    drag.current.moved = false;
  };

  return (
    <div
      ref={root}
      role="group"
      aria-roledescription="carousel"
      aria-label="Research areas"
      className="flex min-h-0 flex-1 flex-col"
      onPointerEnter={(e) => e.pointerType === "mouse" && (hold.current = true)}
      onPointerLeave={(e) =>
        e.pointerType === "mouse" && (hold.current = false)
      }
      onFocus={() => (hold.current = true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          hold.current = false;
      }}
    >
      <Link
        href={`/research#${area.slug}`}
        draggable={false}
        onKeyDown={onKey}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        aria-label={`${area.name}, research area ${index + 1} of ${n}`}
        className="relative block min-h-36 flex-1 touch-pan-y select-none overflow-hidden rounded border-2 border-sign-ink/70 bg-on-paint transition-colors duration-150 ease-road hover:border-sign-ink"
      >
        {/* Without JavaScript, the area as plain type. The dot board draws over it. */}
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center px-5 text-center font-display text-[clamp(22px,2.2vw,30px)] font-bold leading-tight text-paint"
        >
          {area.name}
        </span>
        <MessageBoardLazy
          messages={areas.map((a) => a.name)}
          index={index}
          dir={dir}
        />
      </Link>

      <div className="mt-4 flex min-h-12 flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-small font-semibold text-sign-ink">
          {area.count} {area.count === 1 ? "project" : "projects"}
        </p>
        {area.shields.length ? (
          <ul
            className="flex items-center gap-2"
            aria-label={`Recent projects in ${area.name}`}
          >
            {area.shields.map((s) => (
              <li key={s.slug}>
                <Link
                  href={`/projects/${s.slug}`}
                  className="block rounded-[3px]"
                >
                  <RouteShield number={s.number} band={s.band} size="sm" />
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          className={ctl}
          onClick={() => step(-1, true)}
          aria-label="Previous research area"
        >
          <ArrowLeft size={20} weight="bold" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={ctl}
          onClick={() => step(1, true)}
          aria-label="Next research area"
        >
          <ArrowRight size={20} weight="bold" aria-hidden="true" />
        </button>
        {still ? null : (
          <button
            type="button"
            className={ctl}
            onClick={() => setPlaying((p) => !p)}
            aria-label={
              cycling ? "Stop cycling research areas" : "Cycle research areas"
            }
          >
            {cycling ? (
              <Pause size={20} weight="bold" aria-hidden="true" />
            ) : (
              <Play size={20} weight="bold" aria-hidden="true" />
            )}
          </button>
        )}
        <p
          className="ml-auto font-mono text-small tabular text-sign-ink"
          aria-hidden="true"
        >
          {index + 1} of {n}
        </p>
      </div>
      {/* Announce the area only when the reader moved the board, never while it cycles on its own. */}
      <p
        className="sr-only"
        aria-live={announce ? "polite" : "off"}
        aria-atomic="true"
      >
        {announce ? `${area.name}, ${index + 1} of ${n}` : ""}
      </p>
    </div>
  );
}
