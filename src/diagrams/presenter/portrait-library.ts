import {drawings} from "./art/index.js";
import type {PresenterPose, PortraitLayer} from "./types.js";

/** Node/CLI renders are synchronous. Vite substitutes the on-demand store. */
export function portraitDrawing(pose: PresenterPose): PortraitLayer[] {
  return drawings[pose];
}
