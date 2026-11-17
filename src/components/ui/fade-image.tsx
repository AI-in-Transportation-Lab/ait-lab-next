"use client";

import Image, { type ImageProps } from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";

type State = "idle" | "waiting" | "done";

/**
 * next/image that fades in when it arrives. The server HTML is fully visible (no opacity 0, so no JS means no
 * hidden image). After hydration, an image that has not finished loading is held at opacity 0 over the box's
 * placeholder colour and fades in over 300ms on load. Images already loaded at hydration are left alone.
 * Reduced motion collapses the transition in globals.css.
 */
export function FadeImage({ style, ...props }: ImageProps) {
  const ref = useRef<HTMLImageElement>(null);
  const [state, setState] = useState<State>("idle");

  useEffect(() => {
    const el = ref.current;
    if (el && !el.complete) setState("waiting");
  }, []);

  const fadeStyle: CSSProperties | undefined =
    state === "idle"
      ? undefined
      : {
          opacity: state === "waiting" ? 0 : 1,
          transitionProperty: "opacity, transform",
          transitionDuration: "300ms, 500ms",
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
        };

  return (
    // eslint-disable-next-line jsx-a11y/alt-text -- alt is required by ImageProps and arrives in props
    <Image
      {...props}
      ref={ref}
      onLoad={(e) => {
        props.onLoad?.(e);
        setState((s) => (s === "waiting" ? "done" : s));
      }}
      onError={(e) => {
        props.onError?.(e);
        setState("done");
      }}
      style={{ ...style, ...fadeStyle }}
    />
  );
}
