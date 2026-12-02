"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";

const SHOW_AFTER = 120; // ms before the sign appears; the page dims at once, the sign only for slower loads
const MIN_SHOWN = 250; // ms the sign stays once shown, so it never flickers
const GIVE_UP = 10000; // ms, safety net if a navigation never commits

const SECTIONS: Record<string, [plural: string, single: string]> = {
  "": ["Home", "Home"],
  about: ["About", "About"],
  projects: ["Projects", "Project"],
  research: ["Research", "Research"],
  publications: ["Publications", "Publication"],
  team: ["Team", "Person"],
  tools: ["Tools", "Tool"],
  news: ["News", "Article"],
  story: ["Stories", "Story"],
  courses: ["Courses", "Course"],
  theses: ["Theses", "Thesis"],
  reports: ["Reports", "Report"],
  trbam2026: ["TRBAM 2026", "TRBAM 2026"],
  trbam2027: ["TRBAM 2027", "TRBAM 2027"],
  books: ["Books", "Books"],
};

function nameFor(path: string, linkText: string): string {
  const parts = path.split("/").filter(Boolean);
  const entry = SECTIONS[parts[0] ?? ""];
  if (!entry) return "Next page";
  if (parts.length < 2) return entry[0];
  const text = linkText.replace(/\s+/g, " ").trim();
  return text && text.length <= 34 ? text : entry[1];
}

/**
 * Navigation feedback in two steps. On click (instantly): the clicked link is marked pending and the current page
 * dims slightly (html[data-navigating], styled in globals.css), so the click is acknowledged at once. After 120ms,
 * if the next page has still not rendered, a green "Next exit" sign slides up with the destination.
 * Everything clears the moment the new page is in the DOM: a MutationObserver on <main> sees the page swap, and
 * pathname or search changes are a second signal. Never intercepts clicks. Reduced motion: fade only.
 */
export function RouteSign() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [label, setLabel] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const pending = useRef(false);
  const shownAt = useRef(0);
  const visibleRef = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const observer = useRef<MutationObserver | null>(null);
  const pendingLink = useRef<HTMLAnchorElement | null>(null);

  // Only touches refs and a state setter, so it is stable for the life of the component.
  const finish = useCallback(() => {
    if (!pending.current) return;
    pending.current = false;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    observer.current?.disconnect();
    delete document.documentElement.dataset.navigating;
    pendingLink.current?.removeAttribute("data-pending");
    pendingLink.current = null;
    if (!visibleRef.current) return;
    const wait = Math.max(0, MIN_SHOWN - (Date.now() - shownAt.current));
    timers.current.push(
      setTimeout(() => {
        visibleRef.current = false;
        setVisible(false);
      }, wait),
    );
  }, []);

  useEffect(() => {
    // From now on, any page that mounts got there by client-side navigation (the home intro reads this).
    (window as Window & { __aitHydrated?: boolean }).__aitHydrated = true;
    const onClick = (e: MouseEvent) => {
      // Capture phase: Next's Link calls preventDefault before a bubbling listener would run.
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      // Same page (hash jumps, or the same URL): nothing to wait for.
      if (url.pathname === location.pathname && url.search === location.search) return;
      // Files served from public/ (PDFs, documents) are not page navigations.
      if (/\.[a-z0-9]{2,5}$/i.test(url.pathname)) return;

      finish();
      timers.current.forEach(clearTimeout);
      timers.current = [];
      pending.current = true;
      pendingLink.current = a;
      a.setAttribute("data-pending", "");
      document.documentElement.dataset.navigating = "";

      const text = a.getAttribute("aria-label") || a.textContent || "";
      const name = nameFor(url.pathname, text);

      // The page swap inside <main> is the most direct "rendered" signal.
      const main = document.getElementById("main");
      if (main) {
        observer.current?.disconnect();
        observer.current = new MutationObserver(() => finish());
        observer.current.observe(main, { childList: true });
      }

      timers.current.push(
        setTimeout(() => {
          if (!pending.current) return;
          setLabel(name);
          shownAt.current = Date.now();
          visibleRef.current = true;
          setVisible(true);
        }, SHOW_AFTER),
        setTimeout(() => finish(), GIVE_UP),
      );
    };
    // Back and forward also mean the old target is no longer coming.
    const onPop = () => finish();
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
      timers.current.forEach(clearTimeout);
      observer.current?.disconnect();
    };
  }, [finish]);

  // The route committed (pathname or query changed).
  useEffect(() => {
    finish();
    // The home intro locks scrolling while <html data-hero-intro="on">. Next keeps the home page mounted
    // (hidden) after you leave it, so its own cleanup may never run: release the intro on every other page.
    const html = document.documentElement;
    if (pathname !== "/" && html.dataset.heroIntro === "on") html.dataset.heroIntro = "off";
  }, [finish, pathname, search]);

  return (
    <div
      role="status"
      aria-live="polite"
      data-route-sign data-visible={visible}
      className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-[70] translate-y-[calc(100%+2rem)] opacity-0 transition-[transform,opacity] duration-300 ease-road data-[visible=true]:translate-y-0 data-[visible=true]:opacity-100 motion-reduce:translate-y-0 sm:right-6"
    >
      {label ? (
        <div className="relative flex items-center gap-4 rounded-sign bg-sign px-5 py-3.5 text-sign-ink before:pointer-events-none before:absolute before:inset-1 before:rounded-[10px] before:border-2 before:border-sign-ink before:content-['']">
          <span className="sr-only">Loading {label}</span>
          <span aria-hidden="true" className="relative flex min-w-0 flex-col">
            <span className="font-sans text-[0.6875rem] font-semibold leading-none">Next exit</span>
            <span className="mt-1 max-w-[56vw] truncate font-display text-2xl font-semibold leading-none sm:max-w-[22rem] sm:text-[1.75rem]">
              {label}
            </span>
          </span>
          <ArrowRight size={32} weight="bold" aria-hidden="true" className="relative shrink-0" />
        </div>
      ) : null}
    </div>
  );
}
