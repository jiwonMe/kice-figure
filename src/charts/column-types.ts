import type {AxisCut, WaveStyle} from "./axis-break.js";
import type {DiagramPoint, DiagramAnnotation} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import type {InkPattern} from "../graphics/diagram-pattern.js";
import type {SignalTick} from "./signal-types.js";

export interface ColumnStyle {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  pattern?: InkPattern;
}
export interface ColumnSeries extends ColumnStyle {
  id: string;
  label?: OffsetLabel;
}
export interface ColumnValue extends ColumnStyle {
  /** A grouped ordinate or a signed contribution to its stack. */
  value: number;
  label?: OffsetLabel;
  /** Position a callout on the previous or next category side. Explicit offsets override the dock. */
  labelSide?: "before" | "after";
  showValue?: boolean;
}
export interface ColumnGroup {
  /** Optional centre as a fraction of the category axis. */
  at?: number;
  label?: OffsetLabel;
  values: ColumnValue[];
}
export interface ColumnBreak extends AxisCut, WaveStyle {
  span?: "plot" | "bars";
}
export interface ColumnLegend extends DiagramPoint {
  /** Row-major reading order. Missing series follow in data order. */
  order?: string[];
  columns?: number;
  columnGap?: number;
  swatchWidth?: number;
  swatchHeight?: number;
  rowHeight?: number;
  gap?: number;
  padding?: number;
  paddingX?: number;
  width?: number;
  corner?: number;
  frame?: boolean;
  reverse?: boolean;
  strokeWidth?: number;
}
export interface ColumnChartMark extends DiagramPoint {
  type: "columnChart";
  name?: string;
  /** Lower left of the plot, with positive drawing dimensions. */
  width: number;
  height: number;
  min?: number;
  max: number;
  baseline?: number;
  horizontal?: boolean;
  /** In percent mode the source values remain in their original units. */
  mode?: "grouped" | "stacked" | "percent";
  series: ColumnSeries[];
  groups: ColumnGroup[];
  barWidth?: number;
  gap?: number;
  strokeWidth?: number;
  fontSize?: number;
  valueSize?: number;
  showValues?: boolean;
  frame?: "axes" | "open" | "box" | "none" | "value";
  arrow?: boolean;
  headSize?: number;
  divisions?: number;
  ticks?: SignalTick[];
  tickLength?: number;
  /** Separators inside the frame, halfway between the visible category centres. */
  categoryTickLength?: number;
  grid?: boolean;
  gridDash?: number[];
  gridWidth?: number;
  gridStroke?: string;
  title?: OffsetLabel;
  valueTitle?: OffsetLabel;
  groupTitle?: OffsetLabel;
  legend?: ColumnLegend;
  cut?: ColumnBreak;
  annotations?: DiagramAnnotation[];
}
