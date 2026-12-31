import type { TimedScene } from "./types";
export const FPS = 30;
/** Sahneler arasında kısa bir nefes payı. */
export const sceneFrames = (s: Pick<TimedScene, "duration">) => Math.ceil((s.duration + 0.18) * FPS);
