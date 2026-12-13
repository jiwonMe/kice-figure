import type {CurveKnot} from "../../graphics/cubic.js";
import type {DiagramAngleGuide, DiagramAnnotation, DiagramGuide, DiagramPoint as Point} from "../../graphics/diagram-types.js";
import type {OffsetLabel} from "../../graphics/diagram-label.js";

export interface InclineSuspension {
  pulley: string;
  side: "left" | "right";
  /** Distance from the wheel centre to the top of the load. */
  length: number;
  offset?: number;
}
export interface InclineBody {
  id: string;
  /** A segment index plus a local Bézier parameter, a free centre, or a suspension. */
  at: number | Point | InclineSuspension;
  width: number;
  height?: number;
  shape?: "block" | "ball";
  /** A previous position can follow a suspension without drawing an extra thread. */
  hideThread?: boolean;
  angle?: number;
  lift?: number;
  /** Which point of the lower edge matches the selected position on the track. */
  contact?: "left" | "center" | "right";
  fill?: string;
  dash?: number[];
  strokeWidth?: number;
  label?: OffsetLabel;
  caption?: OffsetLabel;
  arrow?: {
    length: number;
    /** Counterclockwise relative to the body's own local x axis. */
    angle?: number;
    offset?: number;
    gap?: number;
    headSize?: number;
    strokeWidth?: number;
    inward?: boolean;
    label?: OffsetLabel;
  };
}
export interface InclineWheel {
  id: string;
  /** Fixed pin on the profile, or a free point. dx and dy reach the axle. */
  at: number | Point;
  dx: number;
  dy: number;
  radius: number;
  /** Rope contact radius as a fraction of the outer wheel radius. */
  groove?: number;
  armWidth?: number;
  pinRadius?: number;
  strokeWidth?: number;
  fill?: string;
  label?: OffsetLabel;
}
export interface InclineCord {
  id: string;
  from: string | Point;
  to: string | Point;
  /** Each wheel contributes an incoming and an outgoing tangent. */
  via?: {wheel: string; reverse?: boolean}[];
  dash?: number[];
  strokeWidth?: number;
  label?: OffsetLabel;
  segment?: number;
  /** Free ends, measured along the visible span, from 0 to 1. */
  cut?: {segment: number; start: number; end: number; curl?: number};
}
export interface InclineBand {
  from: number;
  to: number;
  thickness: number;
  above?: boolean;
  startEdge?: "normal" | "horizontal" | "vertical";
  endEdge?: "normal" | "horizontal" | "vertical";
  fill?: string;
  label?: OffsetLabel;
}
export interface InclineStation {
  at: number;
  radius?: number;
  label?: OffsetLabel;
}
/** Points are independent. A string binds a measurement to a named feature,
 * e.g. "station:0", "knot:1", "foot:A", "body:B", "wheel:P1" or "end:0". */
export type InclineAnchor = Point | string;
export interface InclineTrackMark extends Point {
  type: "inclineTrack";
  name?: string;
  knots: CurveKnot[];
  bodies?: InclineBody[];
  wheels?: InclineWheel[];
  cords?: InclineCord[];
  bands?: InclineBand[];
  stations?: InclineStation[];
  /** Move the complete stroke along the normal without detaching either end. */
  guides?: (DiagramGuide<InclineAnchor> & {normalOffset?: number})[];
  angles?: DiagramAngleGuide<InclineAnchor>[];
  annotations?: DiagramAnnotation[];
  strokeWidth?: number;
  fontSize?: number;
  dash?: number[];
}
