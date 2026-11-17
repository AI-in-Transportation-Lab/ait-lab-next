import { ShaderChunk, type Material } from "three";

// Subway-Surfers style world bend. Everything is modelled on a straight road;
// the vertex shader pushes far geometry sideways and slightly down in view
// space, so the highway curves away toward the horizon.
const BEND_X = 0.00026;
const BEND_Y = 0.000012;

export function applyBend<T extends Material>(material: T): T {
  if (material.userData.__bent) return material;
  material.userData.__bent = true;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      ShaderChunk.project_vertex.replace(
        "gl_Position = projectionMatrix * mvPosition;",
        `float bendD = max(-mvPosition.z, 0.0);
         mvPosition.x += ${BEND_X.toFixed(6)} * bendD * bendD;
         mvPosition.y -= ${BEND_Y.toFixed(6)} * bendD * bendD;
         gl_Position = projectionMatrix * mvPosition;`,
      ),
    );
  };
  material.customProgramCacheKey = () => "hero3d-bend-v1";
  return material;
}
