import type {AreaLegend, AreaScale} from "./area-key.js";
import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import type {AxisCut, WaveStyle} from "./axis-break.js";
import type {NumericAxis} from "./numeric-axis.js";

export interface BubbleAxis extends NumericAxis {
  unit?: OffsetLabel;
  /** Individual printed tick adjustments. The grid and values stay in place. */
  labelShifts?: Record<string, DiagramPoint>;
  /** A real numeric gap, independent from the decorative axis symbol. */
  cut?: AxisCut & WaveStyle;
  breakAt?: number;
  breakSize?: number;
}
export interface BubblePoint extends DiagramPoint {
  /** The measured quantity represented by area, in the legend's own units. */
  value: number;
  label?: OffsetLabel;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}
export type BubbleLegend = AreaLegend;
export interface BubbleChartMark extends DiagramPoint, AreaScale {
  type: "bubbleChart";
  name?: string;
  /** Lower left corner of the plot. Data values and local page distances never mix. */
  width: number;
  height: number;
  xAxis: BubbleAxis;
  yAxis: BubbleAxis;
  points: BubblePoint[];
  /** A fixed-size scatter plot. Keep any measured areas available for switching back. */
  dotRadius?: number;
  legend?: BubbleLegend;
  title?: OffsetLabel;
  origin?: OffsetLabel;
  frame?: boolean;
  grid?: boolean;
  gridWidth?: number;
  gridDash?: number[];
  fill?: string;
  stroke?: string;
  circleWidth?: number;
  tickSize?: number;
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}
