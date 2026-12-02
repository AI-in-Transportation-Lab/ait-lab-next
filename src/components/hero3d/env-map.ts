import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, type Texture, type WebGLRenderer } from "three";

/*
 * Reflection environments for the vehicles (clearcoat paint, glass, chrome). Two small PMREM maps built from
 * gradients: a clear Texas morning and a dark night with warm sodium panels and the Austin glow. No network
 * HDRI, a few KB of GPU.
 */

function skyDome(top: string, horizon: string, ground: string, horizonBoost: number) {
  const g = new SphereGeometry(50, 32, 16);
  const m = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: { top: { value: new Color(top) }, hor: { value: new Color(horizon).multiplyScalar(horizonBoost) }, gnd: { value: new Color(ground) } },
    vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader:
      "uniform vec3 top; uniform vec3 hor; uniform vec3 gnd; varying vec3 d; void main(){ float up = smoothstep(0.0, 0.55, d.y); float dn = smoothstep(0.0, -0.35, d.y); vec3 c = mix(hor, top, up); c = mix(c, gnd, dn); gl_FragColor = vec4(c, 1.0); }",
  });
  return new Mesh(g, m);
}

function panel(w: number, h: number, x: number, y: number, z: number, color: [number, number, number]) {
  const m = new Mesh(new BoxGeometry(w, h, 0.4), new MeshBasicMaterial({ color: new Color(color[0], color[1], color[2]) }));
  m.position.set(x, y, z);
  m.lookAt(0, 0, 0);
  return m;
}

export type EnvMaps = { day: Texture; night: Texture; dispose: () => void };

export function buildEnvMaps(gl: WebGLRenderer): EnvMaps {
  const pm = new PMREMGenerator(gl);
  const dayScene = new Scene();
  dayScene.add(skyDome("#4f86d4", "#e6edf3", "#7d7360", 1.5));
  dayScene.add(panel(9, 9, -22, 30, -26, [14, 12.5, 10])); // sun
  const day = pm.fromScene(dayScene, 0.03).texture;

  const nightScene = new Scene();
  nightScene.add(skyDome("#04060b", "#ff8a45", "#0a0908", 0.22));
  // sodium luminaires along both sides of the road, overhead and ahead
  for (let i = 0; i < 6; i++) {
    nightScene.add(panel(5, 1.2, -6 + i * 0.4, 20, -32 + i * 14 - 40, [4.2, 3.0, 1.9]));
    nightScene.add(panel(5, 1.2, 8 - i * 0.4, 22, -12 - i * 18, [4.2, 3.0, 1.9]));
  }
  nightScene.add(panel(14, 2.2, 0, 8, -48, [1.2, 0.8, 0.5]));
  const night = pm.fromScene(nightScene, 0.03).texture;

  pm.dispose();
  const doms = [dayScene, nightScene];
  return {
    day,
    night,
    dispose: () => {
      day.dispose();
      night.dispose();
      doms.forEach((s) =>
        s.traverse((o) => {
          const m = o as Mesh;
          if (m.isMesh) {
            m.geometry.dispose();
            (m.material as ShaderMaterial).dispose();
          }
        }),
      );
    },
  };
}
