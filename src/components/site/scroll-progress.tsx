"use client";

import { motion, useScroll, useTransform } from "motion/react";

/**
 * Scroll progress as a dashed yellow centerline along the bottom edge of the header.
 * Driven by motion's useScroll (no scroll listener, no re-renders). Hidden under reduced motion.
 */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const width = useTransform(scrollYProgress, (v) => `${Math.min(1, Math.max(0, v)) * 100}%`);
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 motion-reduce:hidden">
      <motion.div
        className="centerline h-0.5 overflow-hidden"
        style={{ width, "--centerline-color": "var(--paint)" } as never}
      />
    </div>
  );
}
