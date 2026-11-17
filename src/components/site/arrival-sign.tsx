import type { CSSProperties } from "react";
import { ArrowDown } from "@phosphor-icons/react/dist/ssr";

/**
 * The "Now arriving" sign for direct visits (a full page load, not a client navigation; RouteSign covers those).
 * A tiny inline script runs as soon as the HTML is parsed: if the page has not finished loading its images, fonts
 * and scripts 300ms later, the sign slides up with the page name; the load event (or a 10s safety net) clears it,
 * after at least 300ms on screen so it never flickers. Fast loads never show it.
 *
 * The hidden state lives in the element's own inline style, not in a stylesheet, so the sign can never be stuck on
 * screen if CSS is stale, slow or missing. The script changes only that element's style and the name span, which
 * React leaves alone (suppressHydrationWarning).
 */
const SCRIPT = `(function(){try{
var d=document.documentElement,el=document.getElementById("arrival-sign"),n=document.getElementById("arrival-name");
if(!el||document.readyState==="complete")return;
if(location.pathname==="/"&&d.getAttribute("data-hero-intro")==="on")return;
var rm=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
if(n){var t=(document.title||"").split(" · ")[0].trim(),f=t.split(" ")[0];
if(/^\\/projects\\/./.test(location.pathname)&&/\\d/.test(f))t="Project "+f;
else if(t.length>26){var c=t.slice(0,26),s=c.lastIndexOf(" ");t=(s>12?c.slice(0,s):c).replace(/[,:;]$/,"")+"\\u2026";}
n.textContent=t||"AIT Lab";}
function set(on){el.style.visibility=on?"visible":"hidden";el.style.opacity=on?"1":"0";
el.style.transform=on||rm?"none":"translateY(calc(100% + 2rem))";if(on)d.setAttribute("data-arriving","");else d.removeAttribute("data-arriving");}
var shown=0,ended=false;
var show=setTimeout(function(){if(ended)return;set(true);shown=Date.now();},300);
function done(){if(ended)return;ended=true;clearTimeout(show);if(!shown)return;
setTimeout(function(){el.style.opacity="0";el.style.transform=rm?"none":"translateY(calc(100% + 2rem))";
setTimeout(function(){set(false);},320);},Math.max(0,300-(Date.now()-shown)));}
if(document.readyState==="complete")done();else window.addEventListener("load",done,{once:true});
setTimeout(done,10000);
}catch(e){}})();`;

const HIDDEN: CSSProperties = {
  visibility: "hidden",
  opacity: 0,
  transform: "translateY(calc(100% + 2rem))",
  transition: "transform 300ms cubic-bezier(0.16, 1, 0.3, 1), opacity 300ms cubic-bezier(0.16, 1, 0.3, 1)",
};

export function ArrivalSign() {
  return (
    <>
      <div
        id="arrival-sign"
        role="status"
        aria-live="polite"
        style={HIDDEN}
        suppressHydrationWarning
        className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-[70] sm:right-6"
      >
        <div className="relative flex items-center gap-4 rounded-sign bg-sign px-5 py-3.5 text-sign-ink before:pointer-events-none before:absolute before:inset-1 before:rounded-[10px] before:border-2 before:border-sign-ink before:content-['']">
          <span className="relative flex min-w-0 flex-col">
            <span className="font-sans text-[0.6875rem] font-semibold leading-none">Now arriving</span>
            <span
              id="arrival-name"
              suppressHydrationWarning
              className="mt-1 max-w-[56vw] truncate font-display text-2xl font-semibold leading-none sm:max-w-[22rem] sm:text-[1.75rem]"
            >
              AIT Lab
            </span>
          </span>
          <ArrowDown size={32} weight="bold" aria-hidden="true" className="relative shrink-0" />
        </div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
    </>
  );
}
