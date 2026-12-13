import type {InkPattern} from "../graphics/diagram-pattern.js";
import type {ColorStop} from "./gradient.js";
import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";
import type {CurveKnot} from "../graphics/cubic.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";

export interface DrawingContour {
  id: string;
  title?: string;
  /** Shapes with the same non-empty group move as one until a subpath is selected. */
  group?: string;
  knots: CurveKnot[];
  closed?: boolean;
  strokeWidth?: number;
  stroke?: string;
  dash?: number[];
  dashOffset?: number;
  strokeCap?: "butt" | "round" | "square";
  strokeJoin?: "round" | "miter" | "bevel";
  strokeOpacity?: number;
  fillOpacity?: number;
  fill?: string;
  /** Optional gradient from fill to endFill. Positive angles are counterclockwise. */
  endFill?: string;
  /** Extra stops between fill and endFill, relative to the changing portion of a radial gradient. */
  colorStops?: ColorStop[];
  pattern?: InkPattern;
  /** When present, use an elliptical gradient starting at this fraction of the half axes. */
  radialStart?: number;
  /** Follow the outline when the centre can see every point of a closed contour. */
  followContour?: boolean;
  angle?: number;
  opacity?: number;
  label?: OffsetLabel;
}
export interface ContourDrawingMark extends DiagramPoint {
  type: "contourDrawing";
  name?: string;
  shapes: DrawingContour[];
  strokeWidth?: number;
  fontSize?: number;
  annotations?: DiagramAnnotation[];
}
