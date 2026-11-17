"use client";

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { BackSide, Color, Fog, SphereGeometry, ShaderMaterial, type AmbientLight, type Camera, type DirectionalLight, type HemisphereLight, type Mesh, type Scene } from "three";
import { useDay } from "./day";

const NIGHT_BG = new Color("#0C0D0F");
const DAY_HAZE = new Color("#c3daf0");
const DAY_TOP = new Color("#3a82db");

const lerpC = (out: Color, a: Color, b: Color, t: number) => out.lerpColors(a, b, t);

type Rig = {
  scene: Scene;
  camera: Camera;
  mat: ShaderMaterial;
  bg: Color;
  dome: Mesh | null;
  amb: AmbientLight | null;
  hemi: HemisphereLight | null;
  sun: DirectionalLight | null;
};

const C = {
  nightAmb: new Color("#a3adc4"),
  dayAmb: new Color("#ffffff"),
  nightSky: new Color("#5a6f9c"),
  daySky: new Color("#bcd6f2"),
  nightGround: new Color("#1a1410"),
  dayGround: new Color("#8a8070"),
  nightSun: new Color("#a9bcff"),
  daySun: new Color("#fff1d6"),
};

function update(d: number, r: Rig) {
  const { scene, camera, mat, bg } = r;
  lerpC(bg, NIGHT_BG, DAY_HAZE, d);
  if (!scene.background || !(scene.background as Color).isColor) scene.background = new Color();
  (scene.background as Color).copy(bg);
  if (!scene.fog) scene.fog = new Fog(bg.getHex(), 55, 335);
  const fog = scene.fog as Fog;
  fog.color.copy(bg);
  fog.near = 55 + 190 * d; // day: haze only near the horizon
  fog.far = 335 + 365 * d;
  mat.uniforms.bottom.value.copy(bg);
  lerpC(mat.uniforms.top.value, NIGHT_BG, DAY_TOP, d);
  if (r.dome) r.dome.position.copy(camera.position);
  if (r.amb) {
    lerpC(r.amb.color, C.nightAmb, C.dayAmb, d);
    r.amb.intensity = 0.9 + 0.1 * d;
  }
  if (r.hemi) {
    lerpC(r.hemi.color, C.nightSky, C.daySky, d);
    lerpC(r.hemi.groundColor, C.nightGround, C.dayGround, d);
    r.hemi.intensity = 0.35 + 0.5 * d;
  }
  if (r.sun) {
    lerpC(r.sun.color, C.nightSun, C.daySun, d);
    r.sun.intensity = 1.9 + 3.3 * d;
  }
}

/**
 * Sky, fog and lights. One controller for both looks: night is the asphalt-dark scene, day is a hazy
 * clear sky with strong sun and sky light. `day` (0 to 1) comes from the theme and eases in about 600 ms.
 */
export function Atmosphere() {
  const day = useDay();
  const { scene, camera } = useThree();
  const amb = useRef<AmbientLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  const sun = useRef<DirectionalLight>(null);
  const dome = useRef<Mesh>(null);
  const geo = useMemo(() => new SphereGeometry(640, 24, 14), []);
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { top: { value: new Color() }, bottom: { value: new Color() } },
        vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
        fragmentShader:
          "uniform vec3 top; uniform vec3 bottom; varying vec3 vDir; void main(){ float k = smoothstep(0.0, 0.42, vDir.y); gl_FragColor = vec4(mix(bottom, top, k), 1.0);\n#include <colorspace_fragment>\n}",
      }),
    [],
  );
  const bg = useMemo(() => new Color(), []);

  useFrame(() => {
    update(day.current, { scene, camera, mat, bg, dome: dome.current, amb: amb.current, hemi: hemi.current, sun: sun.current });
  });

  return (
    <>
      <mesh ref={dome} geometry={geo} material={mat} renderOrder={-10} frustumCulled={false} />
      <ambientLight ref={amb} color="#a3adc4" intensity={0.9} />
      <hemisphereLight ref={hemi} args={["#5a6f9c", "#1a1410", 0.35]} />
      <directionalLight ref={sun} color="#a9bcff" intensity={1.9} position={[-30, 42, 20]} />
    </>
  );
}
