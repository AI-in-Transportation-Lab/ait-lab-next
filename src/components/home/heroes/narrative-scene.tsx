"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Pause, Play } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";
import {
  FIELD_LABELS,
  NARRATIVES,
  parseNarrative,
  type Narrative,
} from "./narrative-data";
import { rng } from "./rng";

type Phase = "wait" | "type" | "fields" | "hold" | "clear";
type State = { i: number; n: number; f: number; phase: Phase };

/** Characters the model lags behind the typing before it marks an entity. */
const LAG = 9;
/** The sheet starts after the headline has typed itself (see narrative-hero.tsx). */
const START_MS = 2300;
const HOLD_MS = 5200;
const CLEAR_MS = 520;
const FIELD_MS = 22;

/*
 * Pending characters keep their place (visibility, not removal), so the sheet never changes size while it types.
 * Without JS (`noscript` below) everything shows. The caret blinks only while the hero is on screen.
 */
const CSS = `
.nr-sheet [data-p] { visibility: hidden; }
.nr-ruled { background-image: linear-gradient(to bottom, transparent calc(1lh - 1px), var(--line) calc(1lh - 1px)); background-size: 100% 1lh; }
.nr-ent { background-image: linear-gradient(var(--paint-ink), var(--paint-ink)); background-repeat: no-repeat; background-position: 0 92%; background-size: 0% 2px; -webkit-box-decoration-break: clone; box-decoration-break: clone; transition: background-size 420ms cubic-bezier(0.16,1,0.3,1), background-color 150ms, color 150ms; border-radius: 2px; }
.nr-ent[data-m] { background-size: 100% 2px; }
.nr-ent[data-hi] { background-color: var(--paint); color: var(--on-paint); }
.nr-text[data-focus] { color: var(--ink-3); }
.nr-text[data-focus] .nr-ent[data-hi] { color: var(--on-paint); }
.nr-caret { position: absolute; left: 0.04em; top: 0.18lh; width: 0.55ch; height: 0.64lh; background: var(--paint); animation: nr-blink 1060ms steps(1, end) infinite; }
.nr-fade { transition: opacity 420ms cubic-bezier(0.16,1,0.3,1); }
@keyframes nr-blink { 0% { opacity: 1; } 50% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .nr-ent, .nr-fade { transition: none; } .nr-caret { animation: none; } }
`;
const NOSCRIPT = `.nr-sheet [data-p] { visibility: visible; } .nr-sheet .nr-ent { background-size: 100% 2px; }`;

const iconBtn =
  "inline-flex size-11 items-center justify-center rounded border-2 border-line-strong text-ink " +
  "transition-[background-color,border-color] duration-150 ease-road hover:border-ink hover:bg-raised active:translate-y-px";

/** Seeded per-character delays: a steady hand with small variation, longer at punctuation. */
function delays(text: string, seed: number) {
  const r = rng(seed);
  return Array.from(text, (ch) => {
    const base = 15 + r() * 22;
    if (ch === ".") return base + 260;
    if (ch === ",") return base + 130;
    if (ch === " ") return base + 10;
    return base;
  });
}

/** Text with the typed part shown and the rest held in place, plus the caret at the boundary. */
function Typed({
  text,
  shown,
  caret,
}: {
  text: string;
  shown: number;
  caret?: boolean;
}) {
  const k = Math.max(0, Math.min(text.length, shown));
  return (
    <>
      {text.slice(0, k)}
      {caret ? (
        <span className="relative">
          <span className="nr-caret" />
        </span>
      ) : null}
      {k < text.length ? <span data-p="">{text.slice(k)}</span> : null}
    </>
  );
}

/**
 * The narrative sheet: a crash report form. A sample narrative types itself into the ruled field; a text model
 * follows a few characters behind, underlines what it recognizes and numbers each tag in the margin, then fills
 * the structured fields. Hover or tap a tag to see its words. Pause and next sit in the sheet's header.
 * Reduced motion shows one finished, annotated narrative.
 */
export default function NarrativeScene({ footer }: { footer?: ReactNode }) {
  const items = useMemo<Narrative[]>(() => NARRATIVES.map(parseNarrative), []);
  const timing = useMemo(
    () => items.map((it, k) => delays(it.plain, 1626 + k * 97)),
    [items],
  );
  const fieldLen = useMemo(
    () => items.map((it) => it.fields.reduce((s, f) => s + f.length, 0)),
    [items],
  );

  const [s, setS] = useState<State>({ i: 0, n: 0, f: 0, phase: "wait" });
  const [playing, setPlaying] = useState(true);
  const [reduce, setReduce] = useState(false);
  const [live, setLive] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const active = pinned ?? hover;

  // Reduced motion: one finished narrative, no timers.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      setReduce(mq.matches);
      if (mq.matches)
        setS((p) => ({
          i: p.i,
          n: items[p.i].plain.length,
          f: fieldLen[p.i],
          phase: "hold",
        }));
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [items, fieldLen]);

  // Run only on screen and in a visible tab.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let onScreen = false;
    const update = () =>
      setLive(onScreen && document.visibilityState === "visible");
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      update();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", update);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  // The typing clock. One timeout at a time; it stops while paused, off screen, or while a tag is being read.
  const running = live && playing && !reduce && !active;
  useEffect(() => {
    if (!running) return;
    const it = items[s.i];
    let ms = 0;
    let next: State = s;
    if (s.phase === "wait") {
      ms = START_MS;
      next = { ...s, phase: "type" };
    } else if (s.phase === "type") {
      if (s.n >= it.plain.length) {
        ms = 500;
        next = { ...s, phase: "fields" };
      } else {
        ms = timing[s.i][s.n];
        next = { ...s, n: s.n + 1 };
      }
    } else if (s.phase === "fields") {
      if (s.f >= fieldLen[s.i]) {
        ms = 0;
        next = { ...s, phase: "hold" };
      } else {
        ms = FIELD_MS;
        next = { ...s, f: s.f + 1 };
      }
    } else if (s.phase === "hold") {
      ms = HOLD_MS;
      next = { ...s, phase: "clear" };
    } else {
      ms = CLEAR_MS;
      next = { i: (s.i + 1) % items.length, n: 0, f: 0, phase: "type" };
    }
    const t = window.setTimeout(() => setS(next), ms);
    return () => window.clearTimeout(t);
  }, [running, s, items, timing, fieldLen]);

  const goNext = () => {
    setPinned(null);
    setHover(null);
    const i = (s.i + 1) % items.length;
    setS(
      reduce
        ? { i, n: items[i].plain.length, f: fieldLen[i], phase: "hold" }
        : { i, n: 0, f: 0, phase: "type" },
    );
  };

  const cur = items[s.i];
  const done = s.phase === "hold" || s.phase === "clear";

  return (
    <div ref={root} className="nr-sheet relative">
      <style>{CSS}</style>
      <noscript>
        <style>{NOSCRIPT}</style>
      </noscript>

      {/* Sheet header: what this is, which sample, and the controls. */}
      <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-3 sm:px-6">
        <p className="min-w-0 text-small text-ink-2">
          <span className="font-semibold text-ink">Crash narrative</span>
          <span className="meta ml-3 whitespace-nowrap">
            Sample {s.i + 1} of {items.length}
            <span className="hidden sm:inline">
              {" "}
              · {cur.where} · {cur.time}
            </span>
          </span>
        </p>
        <div className="flex shrink-0 gap-2">
          {reduce ? null : (
            <button
              type="button"
              className={iconBtn}
              onClick={() => setPlaying((p) => !p)}
              aria-label={
                playing ? "Pause the narrative" : "Play the narrative"
              }
            >
              {playing ? (
                <Pause size={18} weight="bold" aria-hidden="true" />
              ) : (
                <Play size={18} weight="bold" aria-hidden="true" />
              )}
            </button>
          )}
          <button
            type="button"
            className={iconBtn}
            onClick={goNext}
            aria-label="Next sample narrative"
          >
            <ArrowRight size={18} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </div>

      <p className="sr-only">
        Sample narrative {s.i + 1} of {items.length}, written for this page:{" "}
        {cur.plain} Tags: {cur.tags.map((t) => t.label).join(", ")}.{" "}
        {FIELD_LABELS.map((l, k) => `${l}: ${cur.fields[k]}`).join(". ")}.
      </p>

      {/* Every narrative is stacked in one grid cell, so the sheet is as tall as the longest and never jumps. */}
      <div className="grid">
        {items.map((it, k) => {
          const isCur = k === s.i;
          const n = isCur ? s.n : 0;
          const f = isCur ? s.f : 0;
          const marked = (end: number) =>
            isCur &&
            (n >= end + LAG || s.phase !== "type") &&
            n >= end &&
            s.phase !== "wait";
          const seen = new Set(
            it.segments.filter((g) => g.tag && marked(g.end)).map((g) => g.tag),
          );
          let fieldLeft = f;
          return (
            <div
              key={k}
              className={cn(
                "nr-fade col-start-1 row-start-1 flex flex-col",
                !isCur && "invisible",
                isCur && s.phase === "clear" && "opacity-0",
              )}
              inert={!isCur}
            >
              <div className="grid flex-1 lg:grid-cols-12">
                {/* The narrative field: ruled, with a margin rule in paint like a pad's red line. */}
                <div
                  className="relative flex flex-col px-4 pt-5 pb-6 sm:px-6 lg:col-span-9 lg:pr-10 lg:pl-14"
                  aria-hidden="true"
                >
                  <span className="absolute inset-y-0 left-9 hidden w-0.5 bg-paint-ink/70 lg:block" />
                  <p
                    className="nr-text nr-ruled flex-1 font-mono text-[clamp(0.95rem,0.7rem+0.66vw,1.375rem)] leading-[1.75] text-ink transition-colors duration-150"
                    data-focus={isCur && active ? "" : undefined}
                  >
                    {it.segments.map((g, j) => {
                      const shown = n - g.start;
                      const caret =
                        isCur &&
                        !reduce &&
                        s.phase !== "clear" &&
                        ((g.start <= n && n < g.end) ||
                          (j === it.segments.length - 1 && n >= g.end));
                      if (!g.tag)
                        return (
                          <span key={j}>
                            <Typed text={g.text} shown={shown} caret={caret} />
                          </span>
                        );
                      const m = marked(g.end);
                      return (
                        <span key={j}>
                          <span
                            className="nr-ent"
                            data-m={m ? "" : undefined}
                            data-hi={m && active === g.tag ? "" : undefined}
                            onPointerEnter={(e) =>
                              e.pointerType === "mouse" && m && setHover(g.tag!)
                            }
                            onPointerLeave={(e) =>
                              e.pointerType === "mouse" && setHover(null)
                            }
                          >
                            <Typed text={g.text} shown={shown} caret={caret} />
                          </span>
                          <sup
                            className="relative -top-[0.1em] ml-0.5 align-super text-[0.56em] leading-none text-paint-ink"
                            data-p={m ? undefined : ""}
                          >
                            {g.num}
                          </sup>
                        </span>
                      );
                    })}
                  </p>
                </div>

                {/* The model's tags, numbered like footnotes. */}
                <div className="border-t border-line px-4 pt-4 pb-5 sm:px-6 lg:col-span-3 lg:border-t-0 lg:border-l lg:pt-5">
                  <p className="text-small text-ink-2">Tagged by the model</p>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {it.tags.map((t) => {
                      const on = seen.has(t.key);
                      const hi = active === t.key;
                      return (
                        <li key={t.key} data-p={on ? undefined : ""}>
                          <button
                            type="button"
                            aria-pressed={pinned === t.key}
                            onClick={() =>
                              setPinned((p) => (p === t.key ? null : t.key))
                            }
                            onPointerEnter={(e) =>
                              e.pointerType === "mouse" && setHover(t.key)
                            }
                            onPointerLeave={(e) =>
                              e.pointerType === "mouse" && setHover(null)
                            }
                            className={cn(
                              "inline-flex min-h-11 items-center gap-2 rounded border px-3 text-left text-small transition-colors duration-150 ease-road",
                              hi
                                ? "border-paint bg-paint text-on-paint"
                                : "border-line text-ink hover:border-line-strong hover:bg-surface",
                            )}
                          >
                            <span
                              className={cn(
                                "font-mono text-meta tabular",
                                hi ? "text-on-paint" : "text-paint-ink",
                              )}
                            >
                              {t.num}
                            </span>
                            <span className="font-medium">{t.label}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>

              {/* Structured fields, filled once the narrative is read. */}
              <dl
                className="grid grid-cols-2 border-t border-line lg:grid-cols-4"
                aria-hidden="true"
              >
                {FIELD_LABELS.map((label, c) => {
                  const v = it.fields[c];
                  const shown = Math.min(v.length, fieldLeft);
                  fieldLeft = Math.max(0, fieldLeft - v.length);
                  const caret =
                    isCur &&
                    !reduce &&
                    s.phase === "fields" &&
                    shown > 0 &&
                    shown < v.length;
                  return (
                    <div
                      key={label}
                      className={cn(
                        "min-w-0 px-4 py-4 sm:px-6",
                        c % 2 === 1 && "border-l border-line",
                        c >= 2 && "border-t border-line lg:border-t-0",
                        c === 2 && "lg:border-l",
                      )}
                    >
                      <dt className="meta">{label}</dt>
                      <dd className="mt-1.5 text-body font-semibold text-ink">
                        <span className="relative block">
                          <Typed text={v} shown={shown} caret={caret} />
                          <span
                            className={cn(
                              "centerline absolute inset-x-0 -bottom-1.5 block opacity-70",
                              (shown > 0 || done) && isCur && "invisible",
                            )}
                          />
                        </span>
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          );
        })}
      </div>

      {footer ? (
        <div className="border-t border-line px-4 py-3 sm:px-6">{footer}</div>
      ) : null}
    </div>
  );
}
