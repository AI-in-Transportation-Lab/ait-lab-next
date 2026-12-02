/** Small seeded random generator (mulberry32), so every scene starts from the same layout. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** True from the lg breakpoint, where the canvas sits beside the text rather than behind it. */
export const isWide = () => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches;
