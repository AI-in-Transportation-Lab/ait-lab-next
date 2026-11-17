"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { List, X } from "@phosphor-icons/react/dist/ssr";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { SiteSearch } from "@/components/search/site-search";
import { isActive, primaryLinks, researchMenu, resourcesMenu } from "./nav-data";
import { contactEmail } from "@/lib/seo/site";
import { cn } from "@/lib/cn";

/**
 * Full-screen dark menu for screens below 1024px, with big display-type links. Built on <dialog> opened
 * with showModal(), so focus is trapped, the page behind is inert, and Escape closes it.
 * Body scroll is locked while open.
 */
export function MobileMenu({ pathname }: { pathname: string | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => {
      if (mq.matches) dialog.current?.close();
    };
    mq.addEventListener("change", onChange);
    return () => {
      document.body.style.overflow = prev;
      mq.removeEventListener("change", onChange);
    };
  }, [open]);

  const close = () => dialog.current?.close();

  const bigLink = (href: string) =>
    cn(
      "relative flex min-h-14 items-center py-1 font-display text-[clamp(2.75rem,13vw,4rem)] font-bold leading-none text-ink-2",
      "transition-colors duration-150 ease-road hover:text-ink active:text-ink",
      "aria-[current=page]:text-ink aria-[current=page]:before:absolute aria-[current=page]:before:-left-4 aria-[current=page]:before:top-1/2 aria-[current=page]:before:h-1 aria-[current=page]:before:w-2.5 aria-[current=page]:before:-translate-y-1/2 aria-[current=page]:before:bg-paint",
    ) + (isActive(pathname, href) ? "" : "");

  return (
    <>
      <button
        type="button"
        aria-label="Open menu"
        aria-expanded={open}
        onClick={() => {
          dialog.current?.showModal();
          setOpen(true);
        }}
        className="inline-flex size-11 items-center justify-center rounded text-ink transition-colors duration-150 ease-road hover:bg-line active:translate-y-px lg:hidden"
      >
        <List size={24} weight="bold" aria-hidden="true" />
      </button>
      <dialog
        ref={dialog}
        aria-label="Site menu"
        onClose={() => setOpen(false)}
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto bg-bg p-0 text-ink backdrop:bg-transparent"
      >
        <div className="mx-auto flex min-h-dvh max-w-[1440px] flex-col px-4 sm:px-6">
          <div className="flex h-16 shrink-0 items-center justify-between gap-2">
            <Link href="/" onClick={close} aria-label="AIT Lab, home" className="-ml-1 mr-auto rounded px-1 py-2 text-ink">
              <Logo className="text-[18px]" />
            </Link>
            <SiteSearch />
            <button
              type="button"
              aria-label="Close menu"
              onClick={close}
              className="inline-flex size-11 items-center justify-center rounded text-ink transition-colors duration-150 ease-road hover:bg-line active:translate-y-px"
            >
              <X size={24} weight="bold" aria-hidden="true" />
            </button>
          </div>
          <div aria-hidden="true" className="centerline -mx-4 sm:-mx-6" style={{ "--centerline-color": "var(--paint)" } as React.CSSProperties} />
          <nav aria-label="Site" className="flex-1 py-6">
            <ul>
              {primaryLinks.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    onClick={close}
                    aria-current={isActive(pathname, l.href) ? "page" : undefined}
                    className={bigLink(l.href)}
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
            <ul className="mt-6 border-t border-line pt-4">
              {[...researchMenu, ...resourcesMenu].map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    onClick={close}
                    aria-current={!l.href.includes("#") && isActive(pathname, l.href) ? "page" : undefined}
                    className="relative flex min-h-12 items-center font-display text-[1.75rem] font-semibold leading-none text-ink-2 transition-colors duration-150 ease-road hover:text-ink active:text-ink aria-[current=page]:text-ink aria-[current=page]:before:absolute aria-[current=page]:before:-left-4 aria-[current=page]:before:top-1/2 aria-[current=page]:before:h-1 aria-[current=page]:before:w-2.5 aria-[current=page]:before:-translate-y-1/2 aria-[current=page]:before:bg-paint"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center justify-between gap-4 border-t border-line py-4">
            <a href={`mailto:${contactEmail}`} className="min-h-11 content-center text-small text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink">
              {contactEmail}
            </a>
            <ThemeToggle />
          </div>
        </div>
      </dialog>
    </>
  );
}
