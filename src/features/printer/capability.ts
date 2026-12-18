export type PrintMode = "3d" | "2d";

/** WebGL is required for the 3D printer; everything else gets the flat version. */
export function detectPrintMode(): PrintMode {
  // ?mode=flat forces the fallback, for checking it on capable machines.
  if (new URLSearchParams(window.location.search).get("mode") === "flat") return "2d";
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) return "2d";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return "3d";
  } catch {
    return "2d";
  }
}

export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
