"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera, Vector3 } from "three";
import { CAM_X, CAM_Y, cameraZ } from "./camera-path";

function frameCamera(cam: PerspectiveCamera, w: number, h: number) {
  const portrait = w < h;
  cam.fov = portrait ? 52 : 36;
  if (portrait) cam.setViewOffset(w, h, 0, -h * 0.21, w, h);
  else cam.setViewOffset(w, h, -w * 0.12, h * 0.0, w, h);
  cam.updateProjectionMatrix();
}

export function CameraRig({ progress, small }: { progress: MutableRefObject<number>; small: boolean }) {
  const { camera, size } = useThree();
  const pointer = useRef({ x: 0, y: 0 });
  const smooth = useRef({ x: 0, y: 0 });
  const t = useRef(0);
  const look = useMemo(() => new Vector3(), []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  // Composition: desktop pushes the road to the right of the story text, phones push it down.
  useLayoutEffect(() => {
    frameCamera(camera as PerspectiveCamera, size.width, size.height);
  }, [camera, size, small]);

  const place = (dt: number) => {
    t.current += dt;
    const k = 1 - Math.pow(0.001, dt);
    smooth.current.x += (pointer.current.x - smooth.current.x) * k * 0.6;
    smooth.current.y += (pointer.current.y - smooth.current.y) * k * 0.6;
    const px = smooth.current.x;
    const py = smooth.current.y;
    const tt = t.current + 6;
    const z = cameraZ(progress.current);
    camera.position.set(CAM_X + Math.sin(tt * 0.31) * 0.28 + px * 0.7, CAM_Y + Math.sin(tt * 0.23) * 0.07 - py * 0.25, z);
    look.set(CAM_X + 0.9 + px * 1.4, CAM_Y - 1.55 - py * 0.5, z - 100);
    camera.lookAt(look);
  };

  useLayoutEffect(() => place(0));
  useFrame((_, delta) => place(Math.min(delta, 0.05)));
  return null;
}

