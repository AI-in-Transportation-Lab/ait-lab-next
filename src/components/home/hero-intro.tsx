"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { MARK_PATH, MARK_VIEWBOX } from "@/components/site/logo";
import { INTRO_GATE_SCRIPT } from "./intro-gate";

/** What the hero scene tells the intro. The intro never fakes progress: it only shows what these report. */
export type IntroHandle = {
  /** Real asset load progress, 0 to 100. */
  progress: (percent: number) => void;
  /** The live scene has rendered its first frames: open the road. */
  ready: () => void;
  /** WebGL is unavailable or the scene crashed: reveal the poster. */
  fail: () => void;
};

/** Seen once per browser session. Later visits load the cached scene quickly, so they skip the intro. */
const TIMEOUT = 8000;
const MIN_SHOW = 1400; // ms: long enough for the mark to finish drawing, even when the scene is cached
const PHRASE_HOLD = 700; // ms each status phrase stays up
const EXTEND = 160; // a short beat with the last dash painted, then the screen opens
const OPEN = 760;


// The mark is one path: the A, then three centerline dashes. Split it so each part can animate.
const PARTS = MARK_PATH.split("Z").filter(Boolean).map((p) => `${p}Z`);
const SHAPE = PARTS[0];
// Dashes are laid bottom to top, the way the road is painted away from the viewer.
const DASHES = [PARTS[2], PARTS[1], PARTS[3]];
const EDGES = [
  "M3 28L14.5 4",
  "M29 28L17.5 4",
  "M9 28L16 10",
  "M23 28L16 10",
];

const PHRASES: [number, string][] = [
  [0, "Loading the road"],
  [34, "Placing the traffic"],
  [70, "Lighting the signs"],
  [100, "Opening the road"],
];
const phraseFor = (pct: number) => {
  let out = PHRASES[0][1];
  for (const [at, text] of PHRASES) if (pct >= at) out = text;
  return out;
};

const CSS = `
html:not([data-hero-intro="on"]) .hero-intro{display:none}
html[data-hero-intro="on"]{overflow:hidden}
html[data-hero-intro="on"] .h3d-trails,html[data-hero-intro="on"] .h3d-signglow{display:none}
html[data-hero-intro="on"] .hero-line>span,html[data-hero-intro="on"] .hero-up{animation-play-state:paused}
.hero-intro{position:fixed;inset:0;z-index:70;display:grid;place-items:center;overflow:hidden;background:var(--bg);color:var(--ink);--p:0;
  transition:opacity 520ms cubic-bezier(.16,1,.3,1)}
.hero-intro[data-phase="fade"]{opacity:0}
.hero-intro[data-phase="open"]{pointer-events:none}
.hero-intro__zoom{display:flex;flex-direction:column;align-items:center;transform-origin:50% 42%;will-change:transform,opacity}
.hero-intro[data-phase="open"] .hero-intro__zoom{transform:scale(5.5);opacity:0;
  transition:transform ${OPEN}ms cubic-bezier(.16,1,.3,1),opacity ${OPEN * 0.7}ms cubic-bezier(.16,1,.3,1) ${OPEN * 0.3}ms}
.hero-intro__glow{position:absolute;left:50%;top:50%;width:min(90vw,70rem);aspect-ratio:1;translate:-50% -46%;border-radius:50%;
  background:radial-gradient(closest-side,rgb(255 199 44 / .12),transparent);opacity:calc(.25 + var(--p) * .75);pointer-events:none;
  transition:opacity 600ms cubic-bezier(.16,1,.3,1)}
:root:not(.dark) .hero-intro__glow{background:radial-gradient(closest-side,rgb(255 199 44 / .28),transparent)}
.hero-intro__mark{position:relative;width:clamp(150px,30vmin,300px);height:auto;overflow:visible}
.hero-intro__edge{fill:none;stroke:currentColor;stroke-width:.32;stroke-linecap:square;stroke-dasharray:1;stroke-dashoffset:1;
  animation:hero-intro-draw 1100ms cubic-bezier(.16,1,.3,1) both}
.hero-intro__edge:nth-of-type(2){animation-delay:90ms}
.hero-intro__edge:nth-of-type(3){animation-delay:420ms}
.hero-intro__edge:nth-of-type(4){animation-delay:510ms}
.hero-intro__shape{fill:currentColor;opacity:0;animation:hero-intro-fill 700ms cubic-bezier(.16,1,.3,1) 900ms both}
.hero-intro__dash{fill:var(--paint);transform-box:fill-box;transform-origin:50% 100%;
  transform:scaleY(clamp(0, calc(var(--p) * 3 - var(--i)), 1));
  transition:transform 700ms cubic-bezier(.16,1,.3,1)}
.hero-intro__dash-ghost{fill:var(--paint);opacity:.0;animation:hero-intro-ghost 700ms cubic-bezier(.16,1,.3,1) 1100ms both}
.hero-intro__line{margin-top:clamp(28px,6vmin,56px);height:1.4em;font-family:var(--font-overpass-mono),ui-monospace,monospace;font-size:14px;
  letter-spacing:.04em;color:var(--ink-2);opacity:0;animation:hero-intro-line 600ms cubic-bezier(.16,1,.3,1) 700ms both}
.hero-intro__line span{display:block}
.hero-intro__line span[data-swap]{animation:hero-intro-swap 360ms cubic-bezier(.16,1,.3,1) both}
@keyframes hero-intro-draw{to{stroke-dashoffset:0}}
@keyframes hero-intro-fill{from{opacity:0}to{opacity:1}}
@keyframes hero-intro-ghost{from{opacity:0}to{opacity:.16}}
@keyframes hero-intro-line{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes hero-intro-swap{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion:reduce){.hero-intro{display:none!important}}
`;

/**
 * Full-viewport intro shown instead of the page while the 3D highway loads. The mark's two road edges draw
 * in, then the centerline is painted dash by dash as real load progress arrives. When the live scene is
 * rendering behind it the screen opens like the camera driving through it.
 * It is in the server HTML (so the page never flashes first); the gate script on <html> hides it on devices
 * that will not load the scene. The page content stays in the DOM underneath.
 */
let pendingRelease: ReturnType<typeof setTimeout> | undefined;

export function HeroIntro({ handleRef }: { handleRef: RefObject<IntroHandle | null> }) {
  const root = useRef<HTMLDivElement>(null);
  const [phrase, setPhrase] = useState(PHRASES[0][1]);

  // Arriving by client-side navigation (from another page of the site), the inline gate script in the hero
  // markup does not run. Decide here instead, before the first paint so the page never flashes: same device
  // rules, and skip the intro when this tab has already loaded the scene (its models are cached in memory,
  // so it comes back almost at once). On a direct load the inline script has already decided; leave it.
  useLayoutEffect(() => {
    const w = window as Window & { __aitHydrated?: boolean; __aitSceneReady?: boolean };
    if (!w.__aitHydrated) return;
    const html = document.documentElement;
    if (w.__aitSceneReady) {
      html.dataset.heroIntro = "off";
      return;
    }
    try {
      new Function(INTRO_GATE_SCRIPT)();
    } catch {
      html.dataset.heroIntro = "off";
    }
  }, []);

  // Runs every time the home page becomes visible: a direct load, a client navigation, and also when Next
  // shows the home page again from its kept-alive state (it keeps recently visited pages mounted), so it must
  // not rely on anything remembered from a previous visit. The overlay is never unmounted; CSS shows it only
  // while <html data-hero-intro="on">, so each new showing starts its CSS animations from the beginning.
  useEffect(() => {
    const el = root.current;
    const html = document.documentElement;
    if (!el) return;
    if (pendingRelease) {
      // A dev-only effect re-run, not a real departure: keep going.
      clearTimeout(pendingRelease);
      pendingRelease = undefined;
    }
    if (html.dataset.heroIntro !== "on") return;
    delete el.dataset.phase;
    el.style.setProperty("--p", "0");
    const resetPhrase = requestAnimationFrame(() => setPhrase(PHRASES[0][1]));
    const t0 = performance.now();
    const timers: ReturnType<typeof setTimeout>[] = [];
    let closed = false;
    let best = 0;

    const dismiss = () => {
      html.dataset.heroIntro = "done";
    };
    const open = () => {
      if (closed) return;
      closed = true;
      el.dataset.phase = "extend";
      el.style.setProperty("--p", "1");
      timers.push(
        setTimeout(() => {
          el.dataset.phase = "open";
          dismiss();
        }, EXTEND),
      );
    };
    const fallback = () => {
      if (closed) return;
      closed = true;
      el.dataset.phase = "fade";
      dismiss();
    };
    const wait = (fn: () => void) => {
      const left = MIN_SHOW - (performance.now() - t0);
      if (left > 0) timers.push(setTimeout(fn, left));
      else fn();
    };

    // Each phrase stays up at least PHRASE_HOLD ms. When loading races ahead (a cached scene), skip the
    // in-between steps and go straight to the latest phrase, so the line never flicks through several.
    let shownPhrase = PHRASES[0][1];
    let lastSwap = performance.now();
    let pendingPhrase: string | null = null;
    let phraseTimer: ReturnType<typeof setTimeout> | undefined;
    const showPhrase = (next: string) => {
      if (next === shownPhrase) return;
      pendingPhrase = next;
      if (phraseTimer) return;
      const swap = () => {
        phraseTimer = undefined;
        if (closed || pendingPhrase === null || pendingPhrase === shownPhrase) return;
        shownPhrase = pendingPhrase;
        pendingPhrase = null;
        lastSwap = performance.now();
        setPhrase(shownPhrase);
      };
      const left = PHRASE_HOLD - (performance.now() - lastSwap);
      if (left > 0) {
        phraseTimer = setTimeout(swap, left);
        timers.push(phraseTimer);
      } else swap();
    };

    handleRef.current = {
      progress: (pct) => {
        if (closed) return;
        best = Math.max(best, Math.min(100, pct));
        el.style.setProperty("--p", (best / 100).toFixed(3));
        showPhrase(phraseFor(best));
      },
      ready: () => wait(open),
      fail: () => wait(fallback),
    };
    timers.push(setTimeout(fallback, TIMEOUT));
    return () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(resetPhrase);
      handleRef.current = null;
      // Leaving the home page mid-intro must release the scroll lock. Wait a tick: a dev-only effect re-run
      // re-enters at once and cancels this.
      if (!closed) {
        pendingRelease = setTimeout(() => {
          pendingRelease = undefined;
          if (html.dataset.heroIntro === "on") html.dataset.heroIntro = "off";
        }, 0);
      }
    };
  }, [handleRef]);

  return (
    <div
      ref={root}
      role="status"
      aria-label="Loading the home page scene"
      className="hero-intro"
      data-hero-intro-overlay
    >
      <style>{CSS}</style>
      <noscript>
        <style>{".hero-intro{display:none!important}html{overflow:auto!important}"}</style>
      </noscript>
      <div className="hero-intro__glow" aria-hidden="true" />
      <div className="hero-intro__zoom">
        <svg className="hero-intro__mark" viewBox={MARK_VIEWBOX} aria-hidden="true" focusable="false">
          {EDGES.map((d, i) => (
            <path key={i} d={d} pathLength={1} className="hero-intro__edge" />
          ))}
          <path d={SHAPE} className="hero-intro__shape" />
          {DASHES.map((d, i) => (
            <g key={i}>
              <path d={d} className="hero-intro__dash-ghost" />
              <path d={d} className="hero-intro__dash" style={{ ["--i" as string]: i }} />
            </g>
          ))}
        </svg>
        <div className="hero-intro__line" aria-hidden="true">
          <span key={phrase} data-swap={phrase === PHRASES[0][1] ? undefined : ""}>
            {phrase}
          </span>
        </div>
      </div>
    </div>
  );
}
