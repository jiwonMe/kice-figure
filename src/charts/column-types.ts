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
  showValue?: boolean;
}
export interface ColumnGroup {
  /** Optional centre as a fraction of the category axis. */
  at?: number;
  label?: OffsetLabel;
  values: ColumnValue[];
}
export interface ColumnBreak {
  low: number;
  high: number;
  /** Fraction of the value axis below the omitted interval. */
  at: number;
  span?: "plot" | "bars";
  gap?: number;
  wavelength?: number;
  amplitude?: number;
  strokeWidth?: number;
}
export interface ColumnLegend extends DiagramPoint {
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
  mode?: "grouped" | "stacked";
  series: ColumnSeries[];
  groups: ColumnGroup[];
  barWidth?: number;
  gap?: number;
  strokeWidth?: number;
  fontSize?: number;
  valueSize?: number;
  showValues?: boolean;
  frame?: "axes" | "box" | "none";
  arrow?: boolean;
  headSize?: number;
  divisions?: number;
  ticks?: SignalTick[];
  tickLength?: number;
  grid?: boolean;
  valueTitle?: OffsetLabel;
  groupTitle?: OffsetLabel;
  legend?: ColumnLegend;
  cut?: ColumnBreak;
  annotations?: DiagramAnnotation[];
}
