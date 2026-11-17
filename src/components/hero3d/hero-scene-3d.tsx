"use client";

import { Component, Suspense, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useProgress } from "@react-three/drei";
import { Bloom, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ACESFilmicToneMapping, NoToneMapping } from "three";
import { ToneMappingMode, type BloomEffect, type VignetteEffect } from "postprocessing";
import { DayProvider, mix, useDay } from "./day";
import HeroWorld, { type SceneQuality } from "./scene";

// @react-three/fiber 9.8 still builds a THREE.Clock, which three r183+ flags as
// deprecated. The warning is internal to R3F and harmless; drop just that line.
if (typeof window !== "undefined" && !(window as unknown as { __h3dWarn?: boolean }).__h3dWarn) {
  (window as unknown as { __h3dWarn?: boolean }).__h3dWarn = true;
  const warn = console.warn;
  console.warn = (...args: unknown[]) => {
    if (typeof args[0] === "string" && args[0].includes("THREE.Clock: This module has been deprecated")) return;
    warn.apply(console, args as []);
  };
}

/**
 * Decides when the scene is genuinely ready to be shown, so the intro never opens onto a half-built or
 * stuttering frame. Ready means all three of:
 * 1. no loader is still active (drei's useProgress; a failed asset counts as finished),
 * 2. the world has rendered its first frame (HeroWorld reports it, so its suspended parts are mounted),
 * 3. the GPU has compiled every shader for the full scene (renderer.compileAsync), then a few more frames
 *    have rendered, so the first visible frames are smooth.
 * Capped: once the world is up it is shown within 2.5s even if (1) or (3) never settles, so it can never stick.
 */
function ReadyGate({ worldReady, onReady }: { worldReady: boolean; onReady: () => void }) {
  const { gl, scene, camera } = useThree();
  // Read the loader store imperatively each frame. Subscribing with the hook would re-render this component
  // while models are still rendering (React's "cannot update a component while rendering" warning).
  const stage = useRef<"wait" | "compiling" | "compiled" | "done">("wait");
  const frames = useRef(0);
  const since = useRef(0);

  useFrame(() => {
    if (stage.current === "done" || !worldReady) return;
    const now = performance.now();
    if (!since.current) since.current = now;
    // Never hold the scene back for long: once the world is up, show it within 2.5s whatever happens
    // (a failed or never-reported asset, or a driver whose compileAsync never settles).
    const capped = now - since.current > 2500;
    if (stage.current === "wait") {
      // A failed asset counts as finished (it is not coming); only an active loader means "still loading".
      const { active } = useProgress.getState();
      if (active && !capped) return;
      stage.current = "compiling";
      const finish = () => {
        if (stage.current === "compiling") stage.current = "compiled";
      };
      const r = gl as unknown as { compileAsync?: (s: unknown, c: unknown) => Promise<unknown> };
      if (typeof r.compileAsync === "function") r.compileAsync(scene, camera).then(finish, finish);
      else finish();
      return;
    }
    if (stage.current === "compiling") {
      if (!capped) return;
      stage.current = "compiled";
    }
    frames.current += 1;
    if (frames.current >= 4) {
      stage.current = "done";
      onReady();
    }
  });
  return null;
}

export type HeroScene3DProps = {
  className?: string;
  /** Called once every asset has loaded, all shaders are compiled and the full scene has rendered a few frames. */
  onReady?: () => void;
  /** Called when WebGL is unavailable or the scene crashes. */
  onError?: () => void;
  /** Smoothed scroll progress 0..1 along the highway. Written by the page, read every frame here. */
  progress?: MutableRefObject<number>;
  /** Real asset load progress, 0 to 100, from the loading manager. */
  onProgress?: (percent: number) => void;
};

class Boundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    if (!gl) return false;
    (gl as WebGLRenderingContext).getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function pickQuality(): SceneQuality {
  const small = window.innerWidth < 768 || (navigator.hardwareConcurrency ?? 8) <= 4;
  return { small, bloom: !small, carsPerLane: small ? 5 : 9 };
}

const ZERO = { current: 0 };

function tickPost(d: number, bloom: { intensity: number } | null, vignette: { darkness: number } | null) {
  if (bloom) bloom.intensity = mix(0.85, 0, d);
  if (vignette) vignette.darkness = mix(0.55, 0.18, d);
}

/** Bloom and the vignette belong to the night look. They ease out with the day. */
function PostTick({ bloom, vignette }: { bloom: RefObject<{ intensity: number } | null>; vignette: RefObject<{ darkness: number } | null> }) {
  const day = useDay();
  useFrame(() => tickPost(day.current, bloom.current, vignette.current));
  return null;
}

export function HeroScene3D({ className, onReady, onError, onProgress, progress = ZERO }: HeroScene3DProps) {
  const { progress: loaded } = useProgress();
  useEffect(() => {
    onProgress?.(loaded);
  }, [loaded, onProgress]);
  const host = useRef<HTMLDivElement>(null);
  const bloom = useRef<BloomEffect>(null);
  const vignette = useRef<VignetteEffect>(null);
  const [supported] = useState(() => webglAvailable());
  const [quality] = useState<SceneQuality | null>(() => (supported ? pickQuality() : null));
  const [visible, setVisible] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const dpr: [number, number] = quality?.small ? [1, 1] : [1, 1.5];
  const readyOnce = useRef(false);

  useEffect(() => {
    if (!supported) onError?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    onVis();
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const active = visible && tabVisible;
  const gl = useMemo(
    () =>
      quality?.bloom
        ? { antialias: false, powerPreference: "high-performance" as const, toneMapping: NoToneMapping }
        : { antialias: true, powerPreference: "high-performance" as const, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.15 },
    [quality],
  );

  const [worldReady, setWorldReady] = useState(false);
  const handleFirstFrame = () => setWorldReady(true);
  const handleReady = () => {
    if (readyOnce.current) return;
    readyOnce.current = true;
    // This tab has now loaded the scene once: later visits to the home page in this tab skip the intro.
    (window as Window & { __aitSceneReady?: boolean }).__aitSceneReady = true;
    onReady?.();
  };

  return (
    <div ref={host} className={className} style={{ position: "absolute", inset: 0 }}>
      {quality && (
        <Boundary onError={() => onError?.()}>
          <Canvas
            frameloop={active ? "always" : "never"}
            dpr={dpr}
            gl={gl}
            camera={{ fov: 36, near: 0.5, far: 760, position: [5.4, 4.75, 65] }}
            style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
            onCreated={({ gl: renderer }) => {
              renderer.domElement.addEventListener("webglcontextlost", (e) => {
                e.preventDefault();
                onError?.();
              });
            }}
          >
            <Suspense fallback={null}>
              <DayProvider>
                <HeroWorld quality={quality} active={active} onFirstFrame={handleFirstFrame} progress={progress} />
                <ReadyGate worldReady={worldReady} onReady={handleReady} />
                {quality.bloom && (
                  <>
                    <PostTick bloom={bloom} vignette={vignette} />
                    <EffectComposer multisampling={4} enableNormalPass={false}>
                      <Bloom ref={bloom} mipmapBlur luminanceThreshold={1.0} luminanceSmoothing={0.15} intensity={0.85} radius={0.7} />
                      <Vignette ref={vignette} offset={0.25} darkness={0.55} />
                      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
                    </EffectComposer>
                  </>
                )}
              </DayProvider>
            </Suspense>
          </Canvas>
        </Boundary>
      )}
    </div>
  );
}

export default HeroScene3D;
