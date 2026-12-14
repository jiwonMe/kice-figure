import type {DiagramPoint, DiagramAnnotation} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import type {NumericAxis} from "./numeric-axis.js";
import type {SeriesLegend} from "./series-key.js";

export interface RadarSeries {
  name: string;
  /** Clockwise, starting at the top axis. A missing observation breaks both adjoining edges. */
  values: (number | null)[];
  stroke?: string;
  strokeWidth?: number;
  dash?: number[];
  fill?: string;
  marker?: "circle" | "diamond" | "triangle" | "square";
  radius?: number;
  markerFill?: string;
  hideLegend?: boolean;
  showValues?: boolean;
  /** A leader pinned to the indicated polygon edge, starting at axis 0. */
  label?: OffsetLabel;
  edge?: number;
  at?: number;
}
export interface RadarChartMark extends DiagramPoint {
  type: "radarChart";
  name?: string;
  radius: number;
  /** Horizontal radius divided by the vertical radius. */
  aspect?: number;
  /** Clockwise degrees from vertical. */
  rotation?: number;
  spokes: OffsetLabel[];
  series: RadarSeries[];
  axis: NumericAxis;
  numberSpoke?: number;
  numberSide?: "left" | "right";
  repeatMaximum?: boolean;
  tickOffsets?: Record<string, DiagramPoint>;
  ticks?: "all" | "one" | "none";
  grid?: "none" | "polygon" | "circle";
  gridDash?: number[];
  gridWidth?: number;
  arrow?: boolean;
  extend?: number;
  headSize?: number;
  tickSize?: number;
  tickHalo?: number;
  legend?: SeriesLegend;
  /** Automatically place the legend clear of the plotted area and titles until dragged. */
  autoLegend?: boolean;
  strokeWidth?: number;
  fontSize?: number;
  annotations?: DiagramAnnotation[];
}
