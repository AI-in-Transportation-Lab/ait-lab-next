"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { CaretDown } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";
import { isActive, researchActive, researchMenu, resourcesMenu } from "./nav-data";

export const navLinkClass =
  "relative inline-flex h-11 items-center rounded px-3 text-[15px] font-medium text-ink-2 " +
  "transition-colors duration-150 ease-road hover:text-ink active:translate-y-px " +
  "after:pointer-events-none after:absolute after:inset-x-3 after:bottom-1.5 after:h-0 after:border-b-2 after:border-dashed after:border-transparent " +
  "hover:after:border-line-strong aria-[current=page]:text-ink aria-[current=page]:after:border-paint-ink " +
  "data-[active=true]:text-ink data-[active=true]:after:border-paint-ink";

/**
 * "Research" disclosure menu. A button toggles a short list of links.
 * Escape closes and returns focus to the button, a click outside closes, tabbing out closes.
 */
export function ResearchMenu({ pathname }: { pathname: string | null }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLUListElement>(null);
  const panelId = useId();
  const active = researchActive(pathname);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
        return;
      }
      // Arrow keys, Home and End move between the links once focus is inside the menu.
      const items = Array.from(panel.current?.querySelectorAll<HTMLElement>("a") ?? []);
      const i = items.indexOf(document.activeElement as HTMLElement);
      if (i < 0 || items.length === 0) return;
      const move = (n: number) => {
        e.preventDefault();
        items[(n + items.length) % items.length]?.focus();
      };
      if (e.key === "ArrowDown") move(i + 1);
      else if (e.key === "ArrowUp") move(i - 1);
      else if (e.key === "Home") move(0);
      else if (e.key === "End") move(items.length - 1);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={wrap}
      className="relative"
      onBlur={(e) => {
        if (open && !wrap.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        data-active={active}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            // The list is hidden until the state update lands; focus the first link right after.
            requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>("a")?.focus());
          }
        }}
        className={cn(navLinkClass, "gap-1")}
      >
        Research
        <CaretDown
          size={14}
          aria-hidden="true"
          className={cn("transition-transform duration-150 ease-road", open && "rotate-180")}
        />
      </button>
      <ul
        ref={panel}
        id={panelId}
        hidden={!open}
        className="absolute left-0 top-full z-50 mt-2 min-w-60 rounded border border-line-strong bg-raised p-1.5 shadow-menu"
      >
        {[researchMenu, resourcesMenu].map((group, gi) =>
          group.map((l, i) => (
            <li key={l.href} className={cn(gi > 0 && i === 0 && "mt-1.5 border-t border-line pt-1.5")}>
              <Link
                href={l.href}
                aria-current={!l.href.includes("#") && isActive(pathname, l.href) ? "page" : undefined}
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center rounded px-3 text-[15px] font-medium text-ink-2 hover:bg-line hover:text-ink focus-visible:bg-line aria-[current=page]:text-ink aria-[current=page]:font-semibold"
              >
                {l.label}
              </Link>
            </li>
          )),
        )}
      </ul>
    </div>
  );
}
