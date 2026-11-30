"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { HERO_CHANGE_EVENT } from "@/components/home/heroes/choice";
import { cn } from "@/lib/cn";

/**
 * Header shell. On the home page, while the hero sequence is on screen, the bar is transparent with a soft
 * top-down fade of the page color behind it, so the links stay readable over the night scene and the day scene. One IntersectionObserver on the hero flips it to the normal solid bar once the hero has scrolled
 * under it. No scroll listener.
 */
export function NavBlend({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const home = pathname === "/";
  const [over, setOver] = useState(true);

  useEffect(() => {
    if (!home) return;
    // The bar is 65px tall; the hero counts as under it until its bottom edge reaches the bar's bottom edge.
    const io = new IntersectionObserver(([e]) => setOver(e.isIntersecting), { rootMargin: "-65px 0px 0px 0px", threshold: 0 });
    const watch = () => {
      io.disconnect();
      const hero = document.getElementById("hero-sequence");
      if (hero) io.observe(hero);
    };
    watch();
    // The home page can swap its hero; watch the new one.
    window.addEventListener(HERO_CHANGE_EVENT, watch);
    return () => {
      window.removeEventListener(HERO_CHANGE_EVENT, watch);
      io.disconnect();
    };
  }, [home]);

  const blend = home && over;
  return (
    <header
      data-blend={blend ? "on" : "off"}
      className={cn(
        "sticky top-0 z-40 border-b transition-[background-color,border-color] duration-150 ease-road",
        blend ? "border-transparent bg-transparent" : "border-line bg-bg",
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-28 bg-linear-to-b from-bg/85 to-bg/0 transition-opacity duration-150 ease-road",
          blend ? "opacity-100" : "opacity-0",
        )}
      />
      {children}
    </header>
  );
}
