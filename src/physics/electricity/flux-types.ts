import type {DiagramAnnotation, DiagramPoint} from "../../graphics/diagram-types.js";
import type {OffsetLabel} from "../../graphics/diagram-label.js";

export type PoleName = "first" | "second";
export type FluxEdge = "top" | "bottom" | "left" | "right";
export type FluxAnchor =
  | DiagramPoint
  | {pole: PoleName; side?: "front" | "top" | "bottom"; at?: number}
  | {edge: FluxEdge; at?: number};

export interface FieldLine {
  id: string;
  from: FluxAnchor;
  to: FluxAnchor;
  /** Tangent handles in the unrotated coordinate system, relative to the endpoints. */
  out?: DiagramPoint;
  in?: DiagramPoint;
  /** Reflect through the axis of the poles, its perpendicular bisector, or both. */
  mirror?: "axis" | "across" | "both";
  reverseAcross?: boolean;
  reverse?: boolean;
  arrow?: boolean;
  at?: number;
  headSize?: number;
  strokeWidth?: number;
}
export interface FluxPole {
  label?: OffsetLabel;
  fill?: string;
}

/** A geometric diagram of field lines. It does not integrate physical field equations.
 * x,y is the midpoint. The first pole is at negative x before the rotation.
 * Boundary and face positions run from -1 to 1. On a side of a pole this runs
 * from the outside of the diagram toward the gap.
 */
export interface FieldLinesMark extends DiagramPoint {
  type: "fieldLines";
  name?: string;
  shape: "bar" | "round" | "point";
  length: number;
  span: number;
  gap: number;
  poleWidth: number;
  first?: FluxPole;
  second?: FluxPole;
  lines: FieldLine[];
  frame?: boolean;
  angle?: number;
  fontSize?: number;
  strokeWidth?: number;
  poleStrokeWidth?: number;
  headSize?: number;
  arrows?: boolean;
  annotations?: DiagramAnnotation[];
}
