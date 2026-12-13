import type {DiagramAnnotation, DiagramPoint} from "../../graphics/diagram-types.js";
import type {DiagramAngleGuide, DiagramGuide} from "../../graphics/diagram-types.js";

/** Coordinates in units of the diagram's basis. Sizes and label offsets are print units. */
export type FieldAnchor = string | DiagramPoint;
export interface FieldLabel {
  haloWidth?: number;
  label?: string;
  dx?: number;
  dy?: number;
  fontSize?: number;
}
export interface FieldTick extends FieldLabel {
  at: number;
  length?: number;
  side?: "both" | "positive" | "negative";
}
export interface FieldAxis extends FieldLabel {
  min: number;
  max: number;
  angle?: number;
  ticks?: FieldTick[];
  tickGap?: number;
  tickLength?: number;
  headSize?: number;
  strokeWidth?: number;
}
export interface FieldPoint extends DiagramPoint, FieldLabel {
  id: string;
  kind?: "charge" | "positive" | "negative" | "dot" | "into" | "out" | "hidden" | "sphere";
  /** Restrict dragging to one axis. Defaults to x for a lone x-axis. */
  motion?: "free" | "x" | "y";
  radius?: number;
  dash?: number[];
  fill?: string;
  strokeWidth?: number;
  second?: FieldLabel;
}
export interface FieldVector extends FieldLabel {
  from: FieldAnchor;
  angle: number;
  length: number;
  gap?: number;
  headSize?: number;
  strokeWidth?: number;
  /** Reference direction and angle annotation at the tail, in screen-space degrees. */
  reference?: number;
  angleLabel?: string;
  angleRadius?: number;
  /** A light ray with an integral number of oscillations before the arrowhead. */
  ripple?: {cycles: number; amplitude: number};
  /** Distances from the vector origin along the trajectory, in axis units. */
  trail?: {back: number; forward: number; strokeWidth?: number; dash?: number[]};
}
export type FieldGuide = DiagramGuide<FieldAnchor>;
export type FieldAngle = DiagramAngleGuide<FieldAnchor>;
export interface FieldGrid {
  left: number;
  right: number;
  bottom: number;
  top: number;
  /** Omitted tick arrays generate integer lines. Use [] for no lines in that direction. */
  columns?: number[];
  rows?: number[];
  strokeWidth?: number;
  dash?: number[];
}
export interface FieldRegion extends DiagramPoint, FieldLabel {
  /** Lower left corner in plane coordinates. */
  width: number;
  height: number;
  fill?: string;
  /** Optional ellipse or counterclockwise sector inscribed in the region's local bounds. */
  sector?: {start?: number; sweep?: number};
  border?: "none" | "solid" | "dash" | "dot";
  strokeWidth?: number;
  direction?: "into" | "out" | "unknown" | "parallel" | "moments";
  /** Board angle in degrees. Parallel lines share it, moment cells may override it. */
  angle?: number;
  /** Row-major from the upper left, null is an empty circle. */
  moments?: (number | null)[];
  momentFill?: string;
  columns?: number;
  rows?: number;
  /** Row-major zero-based cells reserved for labels or other objects. */
  hiddenSymbols?: number[];
  symbolSize?: number;
  symbolStrokeWidth?: number;
  /** Fraction of rectangle at each edge before the first/last symbol centre. */
  insetX?: number;
  insetY?: number;
  topInset?: number;
}
export interface FieldCurrent extends FieldLabel {
  /** Fraction along a straight wire, degrees along a circular one. */
  at?: number;
  reverse?: boolean;
  offset?: number;
  length?: number;
  strokeWidth?: number;
}
interface WireBase extends FieldLabel {
  id: string;
  thickness?: number;
  rimWidth?: number;
  surface?: "tube" | "metal" | "solid";
  fill?: string;
  dash?: number[];
  current?: FieldCurrent;
}
export type FieldWire = WireBase &
  (
    | {kind: "straight"; from: DiagramPoint; to: DiagramPoint}
    | {
        kind: "loop";
        center: DiagramPoint;
        radius: number;
        radiusY?: number;
        rotation?: number;
        half?: boolean;
        halfStart?: number;
      }
  );
export interface FieldDiagramMark extends DiagramPoint {
  type: "fieldDiagram";
  name?: string;
  unit: number;
  fontSize?: number;
  strokeWidth?: number;
  radius?: number;
  snap?: number;
  xAxis?: FieldAxis;
  yAxis?: FieldAxis;
  grid?: FieldGrid;
  points: FieldPoint[];
  guides?: FieldGuide[];
  angles?: FieldAngle[];
  vectors?: FieldVector[];
  wires?: FieldWire[];
  regions?: FieldRegion[];
  annotations?: DiagramAnnotation[];
}
