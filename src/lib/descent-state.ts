/**
 * Mutable, frame-level state shared by the scroll engine, the WebGL scene and the HUD.
 * It is deliberately not React state: it changes every frame and is read inside
 * animation loops, so going through React would re-render for nothing.
 */
export const descent = {
  /** Raw scroll progress, 0..1. */
  progress: 0,
  /** Target depth in metres, from the scroll position. */
  depth: 0,
  /** Depth eased over time; what the scene and the HUD display. */
  smoothDepth: 0,
  /** Scroll velocity reported by Lenis. */
  velocity: 0,
  /** Pointer position in normalised device coordinates (-1..1). */
  pointer: { x: 0, y: 0 },
  /** True once the WebGL scene has rendered its first frame. */
  sceneReady: false,
};

export const SCENE_READY_EVENT = "abisso:scene-ready";
