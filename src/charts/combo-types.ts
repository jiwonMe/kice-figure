import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import type {InkPattern} from "../graphics/diagram-pattern.js";

export type ComboSide = "left" | "right";
export type ComboKind = "bar" | "line" | "point";
export type ComboMarker = "circle" | "square" | "diamond" | "triangle";
export interface ComboAxis {
  min?: number;
  max: number;
  /** Major labels are spaced in data units, with optional unlabelled subdivisions. */
  step?: number;
  subdivisions?: number;
  /** Major label alignment in subdivisions, measured from the lower limit. */
  labelOffset?: number;
  /** Replace a printed tick label without changing data or scale. */
  labels?: Record<string, string>;
  tickLength?: number;
  labelGap?: number;
  /** Lift the first label to clear the horizontal unit. */
  minLabelInset?: number;
  hideZero?: boolean;
  hidden?: boolean;
  title?: OffsetLabel;
}
export interface ComboSeries {
  name: string;
  kind: ComboKind;
  axis?: ComboSide;
  /** One value per category. A null is a gap, never an implicit zero. */
  values: (number | null)[];
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  pattern?: InkPattern;
  marker?: ComboMarker;
  radius?: number;
  interpolation?: "linear" | "smooth" | "step";
  dash?: number[];
  showValues?: boolean;
  hideLegend?: boolean;
  label?: OffsetLabel;
}
export interface ComboLegend extends DiagramPoint {
  fontSize?: number;
  frame?: boolean;
  padding?: number;
  gap?: number;
  columns?: number;
  rowHeight?: number;
  swatchWidth?: number;
  swatchHeight?: number;
  width?: number;
  strokeWidth?: number;
}
export interface ComboChartMark extends DiagramPoint {
  type: "comboChart";
  name?: string;
  /** Lower left origin, shared categories and up to two independent scales. */
  width: number;
  height: number;
  categories: string[];
  series: ComboSeries[];
  left: ComboAxis;
  right?: ComboAxis;
  stacked?: boolean;
  barWidth?: number;
  barGap?: number;
  /** Distance to the outer categories in multiples of category spacing. */
  inset?: number;
  frame?: "box" | "axes" | "open";
  grid?: "left" | "right";
  gridDash?: number[];
  gridWidth?: number;
  categoryTicks?: "center" | "between";
  categoryGap?: number;
  categorySize?: number;
  categoryLeading?: number;
  tickSize?: number;
  categoryTitle?: OffsetLabel;
  title?: OffsetLabel;
  fontSize?: number;
  strokeWidth?: number;
  legend?: ComboLegend;
  annotations?: DiagramAnnotation[];
}
