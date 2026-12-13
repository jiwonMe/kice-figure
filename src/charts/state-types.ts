import type {DiagramPoint, DiagramAnnotation, DiagramGuide} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import type {DirectedCurve} from "../drawing/directed-curve.js";

export interface StateAxis {
  length: number;
  title?: OffsetLabel;
  /** Distance to the centre of the axis break in diagram units. */
  breakAt?: number;
  breakSize?: number;
  headSize?: number;
  strokeWidth?: number;
}
export interface StateProjection {
  label?: OffsetLabel;
  strokeWidth?: number;
  dash?: number[];
}
export interface StatePoint {
  id: string;
  /** A state ID links one coordinate to the corresponding coordinate of another point. */
  x: number | string;
  y: number | string;
  dot?: number;
  label?: OffsetLabel;
  xGuide?: StateProjection;
  yGuide?: StateProjection;
}
export type StateAnchor = DiagramPoint | string | {state: string; axis: "x" | "y"};
export interface StatePathMark extends DiagramPoint {
  type: "statePath";
  name?: string;
  /** Chart origin at x, y. Each axis uses positive mathematical values and its own scale. */
  xUnit?: number;
  yUnit?: number;
  xAxis: StateAxis;
  yAxis: StateAxis;
  origin?: OffsetLabel;
  points: StatePoint[];
  paths: DirectedCurve[];
  guides?: DiagramGuide<StateAnchor>[];
  dot?: number;
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}
