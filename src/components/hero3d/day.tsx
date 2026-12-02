"use client";

import { createContext, useContext, useEffect, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";

/** 0 is night, 1 is day. Follows the theme class on <html> and eases over about 600 ms. No remount. */
const DayCtx = createContext<MutableRefObject<number>>({ current: 0 });

export const useDay = () => useContext(DayCtx);

export const isLightTheme = () => typeof document !== "undefined" && !document.documentElement.classList.contains("dark");

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function DayProvider({ children }: { children: ReactNode }) {
  const [init] = useState(() => (isLightTheme() ? 1 : 0));
  const day = useRef(init);
  const target = useRef(init);
  useEffect(() => {
    const html = document.documentElement;
    const sync = () => {
      target.current = isLightTheme() ? 1 : 0;
    };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(html, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const d = target.current - day.current;
    day.current = Math.abs(d) < 0.002 ? target.current : day.current + d * (1 - Math.exp(-dt * 6));
  });
  return <DayCtx.Provider value={day}>{children}</DayCtx.Provider>;
}
