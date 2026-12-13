import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import type {InkPattern} from "../graphics/diagram-pattern.js";
export interface RadialLabel extends OffsetLabel {
  /** Fraction of the arc and radial thickness used as the attachment point. */
  at?: number;
  depth?: number;
  /** Add the calculated share to the name. */
  percent?: "inline" | "below";
  /** Bend a leader into a short horizontal line. */
  elbow?: number;
}
export interface RadialSlice {
  value: number;
  fill?: string;
  pattern?: InkPattern;
  label?: RadialLabel;
}
export interface RadialBand {
  /** Relative thickness between the hole and the perimeter. */
  weight?: number;
  slices: RadialSlice[];
}
export interface CycleArrows {
  width?: number;
  headSize?: number;
  headWidth?: number;
  reverse?: boolean;
  fill?: string;
  strokeWidth?: number;
}
/** Arc around the diagram, or a marker travelling on a full circle. */
export interface RadialGuide {
  start: number;
  sweep: number;
  offset: number;
  strokeWidth?: number;
  dash?: number[];
  arrow?: boolean;
  headSize?: number;
  dot?: number;
  label?: OffsetLabel;
}
/** Angles start at 12 o'clock and increase clockwise. */
export interface RadialDiagramMark extends DiagramPoint {
  type: "radialDiagram";
  name?: string;
  radius: number;
  hole?: number;
  start?: number;
  sweep?: number;
  bands: RadialBand[];
  cycle?: CycleArrows;
  guides?: RadialGuide[];
  center?: OffsetLabel;
  caption?: OffsetLabel;
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}
