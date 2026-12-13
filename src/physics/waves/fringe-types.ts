import type {DiagramAnnotation, DiagramPoint} from "../../graphics/diagram-types.js";
import type {OffsetLabel} from "../../graphics/diagram-label.js";

/** Coordinates along the band are multiples of the distance between adjacent bright fringes. */
export interface FringeMeasure {
  start: number;
  cycles?: number;
  /** Signed perpendicular distance from the middle of the band. */
  baseline: number;
  extension?: number;
  clearance?: number;
  dash?: number[];
  label?: OffsetLabel;
  headSize?: number;
}
export interface FringeStrip {
  width: number;
  height: number;
  period: number;
  /** Displacement of the reference bright centre from the band's midpoint. */
  phase?: number;
  dark?: number;
  light?: number;
  profile?: "soft" | "linear" | "cosine";
  measure?: FringeMeasure;
}
export interface FringeSample {
  id: string;
  at: number;
  offset?: number;
  dot?: number;
  fill?: string;
  label?: OffsetLabel;
  halo?: number;
}
export interface FringePatternMark extends FringeStrip, DiagramPoint {
  type: "fringePattern";
  name?: string;
  vertical?: boolean;
  fontSize?: number;
  samples?: FringeSample[];
  title?: OffsetLabel;
  annotations?: DiagramAnnotation[];
}
