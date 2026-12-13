import type {DiagramPoint, DiagramAnnotation} from "../../graphics/diagram-types.js";
import type {OffsetLabel} from "../../graphics/diagram-label.js";
/** A quadratic or uniform circular path over one normalized time interval. */
export interface TrajectoryArc {
  id: string;
  start: DiagramPoint;
  end: DiagramPoint;
  /** Height above the chord at half time, positive upwards on the page. */
  rise: number;
  /** Horizontal offset from the chord at half time, positive rightwards. */
  sway?: number;
  /** Signed central angle, counterclockwise in degrees. Circular paths use
   * the endpoints and this angle instead of the quadratic offsets. */
  sweep?: number;
  /** A constraint recomputes the offsets when an endpoint is moved. */
  mode?:
    | "free"
    | "levelStart"
    | "levelEnd"
    | "verticalStart"
    | "verticalEnd"
    | "verticalToLevel"
    | "levelToVertical"
    | "circular"
    | "straight";
  line?: "dashed" | "solid" | "hidden";
  dash?: number[];
  stroke?: string;
  strokeWidth?: number;
}
export interface TrajectoryVector {
  /** Signed length along the tangent. Negative values point backwards. */
  length: number;
  gap?: number;
  /** Absolute angle in degrees counterclockwise from the horizontal. Omit to follow the tangent. */
  angle?: number;
  strokeWidth?: number;
  headLength?: number;
  headWidth?: number;
  label?: OffsetLabel;
}
export type TrajectorySymbol = "dot" | "ball" | "outline" | "ghost" | "direction" | "none";
export interface TrajectoryPoint {
  arc: string;
  /** Fraction of the elapsed time on this path. A peak follows the highest point. */
  at: number | "peak";
  kind?: TrajectorySymbol;
  radius?: number;
  strokeWidth?: number;
  fill?: string;
  dash?: number[];
  center?: number;
  /** Angle from the path to the ball centre, or from the centre to a mark on the rim.
   * Relative bearings use the tangent as zero, so ±90 stays normal to a curved track. */
  contact?: {angle: number; dot?: number; rim?: boolean; relative?: boolean};
  /** A direction marker follows the local tangent, even after bending the path. */
  reverse?: boolean;
  label?: OffsetLabel;
  vector?: TrajectoryVector;
}
export interface TrajectoryMark extends DiagramPoint {
  type: "trajectory";
  name?: string;
  arcs: TrajectoryArc[];
  points?: TrajectoryPoint[];
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}
