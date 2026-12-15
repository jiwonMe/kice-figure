import archive from "./large.json" with {type: "json"};
import type {PresenterPose} from "./types.js";
// Vite substitutes a lazy store. CLI and library calls remain synchronous.
export const printPortrait = (pose: PresenterPose) => archive[pose];
