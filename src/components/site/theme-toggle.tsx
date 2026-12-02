"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";

const subscribe = () => () => {};

/**
 * Switches between light and dark. The icon follows the CSS theme class, so it is
 * right before hydration and there is no flash. First visit follows the system setting.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const dark = mounted && resolvedTheme === "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label="Dark theme"
      aria-pressed={dark}
      className={cn(
        "inline-flex size-11 items-center justify-center rounded text-ink-2",
        "transition-colors duration-150 ease-road hover:bg-line hover:text-ink active:translate-y-px",
        className,
      )}
    >
      <Sun size={18} aria-hidden="true" className="hidden dark:block" />
      <Moon size={18} aria-hidden="true" className="block dark:hidden" />
    </button>
  );
}
