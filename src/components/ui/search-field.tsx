"use client";

import { useId, useRef } from "react";
import { MagnifyingGlass, X } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";

type SearchFieldProps = {
  /** Visible to screen readers. Short: "Search projects". */
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Name for form submission, optional. */
  name?: string;
  /** Show a "/" keycap hint. The site palette (SiteSearch) owns the "/" key, so this only draws the hint. Leave off. */
  shortcut?: boolean;
  className?: string;
};

/** Search input: 48px tall, magnifier, clear button, optional keycap hint. Controlled. */
export function SearchField({ label, value, onChange, placeholder, name, shortcut, className }: SearchFieldProps) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);

  return (
    <div role="search" className={cn("relative", className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <MagnifyingGlass
        size={20}
        weight="bold"
        aria-hidden="true"
        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-2"
      />
      <input
        ref={ref}
        id={id}
        name={name}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? label}
        autoComplete="off"
        spellCheck={false}
        className={cn(
          "h-12 w-full rounded border-2 border-line-strong bg-surface pl-12 pr-12 text-[15px] text-ink",
          "placeholder:text-ink-3 hover:border-ink focus:border-ink",
          "transition-[border-color,color] duration-150 ease-road",
          "[&::-webkit-search-cancel-button]:hidden",
        )}
      />
      {value ? (
        <button
          type="button"
          onClick={() => {
            onChange("");
            ref.current?.focus();
          }}
          aria-label="Clear search"
          className="absolute right-1 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded text-ink-2 transition-[border-color,color] duration-150 ease-road hover:text-ink"
        >
          <X size={18} weight="bold" aria-hidden="true" />
        </button>
      ) : shortcut ? (
        <kbd
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 hidden h-6 min-w-6 -translate-y-1/2 items-center justify-center rounded border border-line-strong px-1.5 font-mono text-meta text-ink-3 md:inline-flex"
        >
          /
        </kbd>
      ) : null}
    </div>
  );
}
