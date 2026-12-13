import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";

/** Direction on the page, counterclockwise from the right, and magnitude.
 * In barb mode the staff points upwind. Offsets are relative to the grid site.
 * An empty cell is null, distinct from a calm observation of speed zero. */
export type WindSample = [angle: number, speed: number, cover?: number, dx?: number, dy?: number];
export interface WindFieldMark extends DiagramPoint {
  type: "windField";
  name?: string;
  mode?: "arrow" | "barb";
  /** Rows run downward, columns to the right. */
  samples: (WindSample | null)[][];
  pitchX: number;
  pitchY: number;
  /** Paper units per unit of speed and position of the station on the arrow. */
  scale?: number;
  anchor?: number;
  headSize?: number;
  headWidth?: number;
  /** Speed represented by a long feather. */
  barbUnit?: number;
  /** Short feathers per long one, typically two or five. */
  divisions?: number;
  staff?: number;
  feather?: number;
  featherPitch?: number;
  featherAngle?: number;
  radius?: number;
  reference?: DiagramPoint & {speed: number; label?: OffsetLabel};
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}
