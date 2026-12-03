"use client";

import { useState } from "react";
import { ArrowUp } from "@phosphor-icons/react/dist/ssr";
import { useMotionValueEvent, useScroll } from "motion/react";
import { cn } from "@/lib/cn";

/**
 * "Back to top" button in the bottom right corner. It appears once the reader is more than a screen and a
 * half down the page. Scroll position comes from motion's useScroll (no scroll listener); the state only
 * changes when the threshold is crossed. After the jump, focus moves to the top of the main content so
 * keyboard users don't lose their place.
 */
export function ScrollToTop() {
  const { scrollY } = useScroll();
  const [shown, setShown] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => {
    const next = y > window.innerHeight * 1.5;
    if (next !== shown) setShown(next);
  });

  const toTop = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    const main = document.getElementById("main");
    if (main) {
      if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
      main.focus({ preventScroll: true });
    }
  };

  return (
    <button
      type="button"
      onClick={toTop}
      aria-label="Back to top"
      title="Back to top"
      className={cn(
        "fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-[60] flex size-12 items-center justify-center rounded border-2 border-line-strong bg-surface text-ink sm:right-6",
        "transition-[opacity,visibility,background-color,border-color] duration-300 ease-road hover:border-ink hover:bg-raised active:translate-y-px",
        shown ? "visible opacity-100" : "invisible opacity-0",
      )}
    >
      <ArrowUp size={20} weight="bold" aria-hidden="true" />
    </button>
  );
}
