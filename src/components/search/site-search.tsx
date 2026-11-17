"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import { prefetchIndex } from "@/lib/search/client";
import { SearchPalette } from "./search-palette";

type SiteSearchProps = {
  className?: string;
};

function isTypingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

/*
 * One shared store, because the nav and the mobile menu each render a trigger. Only the first
 * mounted trigger hosts the palette (portaled to body) and the key listener is installed once.
 */
type Snapshot = { open: boolean; host: number };
let snapshot: Snapshot = { open: false, host: -1 };
let hosts: number[] = [];
let nextId = 0;
const listeners = new Set<() => void>();

function publish(patch: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((l) => l());
}
const setOpen = (open: boolean) => publish({ open });

function onKey(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
    e.preventDefault();
    setOpen(!snapshot.open);
    return;
  }
  if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !e.defaultPrevented) {
    if (isTypingTarget(e.target)) return;
    e.preventDefault();
    setOpen(true);
  }
}

function register(id: number) {
  hosts.push(id);
  if (hosts.length === 1) window.addEventListener("keydown", onKey);
  publish({ host: hosts[0]! });
  return () => {
    hosts = hosts.filter((h) => h !== id);
    if (hosts.length === 0) window.removeEventListener("keydown", onKey);
    publish({ host: hosts[0] ?? -1 });
  };
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const getSnapshot = () => snapshot;
const serverSnapshot: Snapshot = { open: false, host: -1 };
const getServerSnapshot = () => serverSnapshot;

const subscribeNever = () => () => {};
const isMacServer = (): boolean | null => null;
function isMacClient(): boolean {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  return /mac|iphone|ipad/i.test(nav.userAgentData?.platform ?? navigator.platform ?? "");
}

/**
 * Nav search trigger plus the command palette. Cmd/Ctrl+K toggles the palette anywhere,
 * "/" opens it when focus is not in a field (and nothing else claimed the key). The index is
 * fetched on first hover, focus or open.
 */
export function SiteSearch({ className }: SiteSearchProps) {
  const mac = useSyncExternalStore(subscribeNever, isMacClient, isMacServer);
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [id] = useState(() => nextId++);
  useEffect(() => register(id), [id]);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          // Inside the modal mobile menu the page behind is inert: close the menu first so the palette is usable.
          const dlg = e.currentTarget.closest("dialog");
          if (dlg?.open) dlg.close();
          setOpen(true);
        }}
        onPointerEnter={prefetchIndex}
        onFocus={prefetchIndex}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        data-search-trigger
        className={cn(
          "inline-flex h-10 items-center justify-center gap-2 rounded border border-line-strong px-2.5 text-[15px] text-ink-2",
          "hover:border-ink hover:text-ink sm:min-w-[9.5rem] sm:justify-start",
          "min-w-10",
          className,
        )}
      >
        <MagnifyingGlass size={18} weight="bold" aria-hidden="true" />
        <span className="max-sm:sr-only">Search</span>
        <kbd
          aria-hidden="true"
          className={cn(
            "ml-auto hidden h-6 items-center rounded border border-line-strong px-1.5 font-mono text-meta text-ink-3 md:inline-flex",
            mac === null && "invisible",
          )}
        >
          {mac === false ? "Ctrl K" : "⌘K"}
        </kbd>
      </button>
      {state.open && state.host === id ? createPortal(<SearchPalette onClose={close} />, document.body) : null}
    </>
  );
}
