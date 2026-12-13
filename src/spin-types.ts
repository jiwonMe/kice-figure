import type {DiagramPoint, DiagramAnnotation} from "./diagram-types.js";
import type {OffsetLabel} from "./diagram-label.js";

/** A printed choice can deliberately show repeated or overfilled spins. */
export interface SpinGroup {
  boxes: string[];
  gapBefore?: number;
  label?: OffsetLabel;
}
export interface OrbitalBoxesMark extends DiagramPoint {
  type: "orbitalBoxes";
  name?: string;
  width: number;
  height: number;
  gap?: number;
  groups: SpinGroup[];
  spinHeight?: number;
  spacing?: number;
  headSize?: number;
  headWidth?: number;
  spinWidth?: number;
  label?: OffsetLabel;
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}
