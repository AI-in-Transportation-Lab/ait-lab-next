/** Renderer names that mean WebGL is running on the CPU (no usable GPU): the 3D scene would crawl there. */
export const SOFTWARE_GL = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/**
 * True when this browser's WebGL is a software renderer (old hardware, disabled graphics acceleration,
 * some virtual machines, headless test browsers). Those devices get the still poster instead of the scene.
 */
export function softwareRenderer(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") || canvas.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return SOFTWARE_GL.test(name);
  } catch {
    return false;
  }
}
