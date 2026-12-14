import type {AxisCut, WaveStyle, BreakInterval} from "./axis-break.js";
import type {NumericAxis as ComboAxis} from "./numeric-axis.js";
export type {ComboAxis};
import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import type {InkPattern} from "../graphics/diagram-pattern.js";

export type ComboSide = "left" | "right";
export type ComboKind = "bar" | "line" | "point";
export type ComboMarker = "circle" | "square" | "diamond" | "triangle";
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
  /** Zero-based bar series to align a line or point with, even on the opposite scale. */
  alignBar?: number;
  label?: OffsetLabel;
  /** Zero-based category position. Fractions follow line segments. Defaults to the last observation. */
  labelAt?: number;
}
export type {SeriesLegend as ComboLegend} from "./series-key.js";
import type {SeriesLegend as ComboLegend} from "./series-key.js";
/** A single printed band. Each axis can omit a different interval in its own units. */
export interface ComboBreak extends AxisCut, WaveStyle {
  right?: BreakInterval;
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
  cut?: ComboBreak;
  stacked?: boolean;
  barWidth?: number;
  barGap?: number;
  /** Distance to the outer categories in multiples of category spacing. */
  inset?: number;
  frame?: "box" | "axes" | "open";
  grid?: "left" | "right";
  /** Draw a solid zero reference. "center" keeps unbroken scales symmetric around 0. */
  zeroLine?: ComboSide | "center";
  zeroDash?: number[];
  /** Count minor ticks too when placing horizontal grid lines. */
  gridMinor?: boolean;
  gridEvery?: number;
  gridDash?: number[];
  gridWidth?: number;
  categoryAxis?: import("./category-axis.js").CategoryAxis;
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
