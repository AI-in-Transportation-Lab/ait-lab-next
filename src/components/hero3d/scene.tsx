"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Atmosphere } from "./atmosphere";
import { CameraRig } from "./camera-rig";
import { loadSignFont } from "./signs";
import { Environment } from "./environment";
import type { SceneQuality } from "./models";
import { RoadScene } from "./road-scene";
import { TrafficSystem, VEHICLES } from "./traffic-system";

const MODEL_URLS = [
  ...VEHICLES.map((v) => v.url),
  "/models/lamp-double.glb",
  "/models/lamp-single.glb",
  "/models/oak-twisted.glb",
  "/models/oak-round.glb",
  "/models/cedar-a.glb",
  "/models/cedar-b.glb",
  "/models/scrub.glb",
  "/models/rock-large.glb",
  "/models/rock-medium.glb",
];

MODEL_URLS.forEach((u) => useGLTF.preload(u, false, true));

/** The hero world: real-dimension I-35 with frontage roads, a Hill Country edge and photoreal-ish vehicles. */
export type { SceneQuality } from "./models";

export default function HeroWorld({
  quality,
  active,
  onFirstFrame,
  progress,
}: {
  quality: SceneQuality;
  active: boolean;
  onFirstFrame: () => void;
  progress: MutableRefObject<number>;
}) {
  // Every model is preloaded per URL above, and each part loads its own model with the same per-URL key, so
  // each file is fetched and parsed once. The parts suspend inside the scene's Suspense boundary, so nothing
  // is shown until all of them are in. (Do not also load MODEL_URLS as one array: that is a second cache key,
  // and it downloads and parses every model twice.)
  // Do not clear the model cache when this unmounts. Next keeps the home page alive (hidden) after you leave
  // it, and hiding runs effect cleanups: clearing here made the scene suspend and re-download and re-parse
  // every model on the way back, which showed as a stuck, laggy scene. The models are about 0.8 MB, so they
  // stay in memory for the life of the tab and returning to the home page is instant.
  const frames = useRef(0);
  const [signsReady, setSignsReady] = useState(false);
  const signsRef = useRef(false);
  useEffect(() => {
    let alive = true;
    loadSignFont().then(() => {
      if (!alive) return;
      signsRef.current = true;
      setSignsReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);
  const fired = useRef(false);
  useFrame(() => {
    if (fired.current || !signsRef.current) return;
    if (++frames.current >= 3) {
      fired.current = true;
      onFirstFrame();
    }
  });
  return (
    <>
      <Atmosphere />
      <CameraRig progress={progress} small={quality.small} />
      <RoadScene signsReady={signsReady} />
      <Environment quality={quality} />
      <TrafficSystem quality={quality} active={active} />
    </>
  );
}
