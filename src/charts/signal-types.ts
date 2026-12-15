import type {DiagramAnnotation, DiagramGuide, DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import type {CurveKnot} from "../graphics/cubic.js";
import type {FieldGrid} from "../physics/electricity/field-types.js";
import type {SeriesLegend} from "./series-key.js";
import type {ComboMarker} from "./combo-types.js";

export interface SignalTick {
  at: number;
  /** Share this tick with knots on this scale (linkX or linkY). */
  link?: string;
  /** Project this tick to live intersections with the plotted curves. */
  reading?: {
    series?: string;
    nearest?: boolean;
    project?: boolean;
    /** Orthogonal projection captions, nearest to farthest. */
    labels?: OffsetLabel[];
    /** Captions on the intersections themselves, in the same order. */
    markers?: OffsetLabel[];
    dot?: number;
    strokeWidth?: number;
    dash?: number[];
  };
  label?: OffsetLabel;
  length?: number;
  side?: "both" | "positive" | "negative";
}
export interface SignalAxis {
  /** Data domain and drawing units per data unit. Zero is at the mark origin. */
  min?: number;
  max: number;
  unit: number;
  title?: OffsetLabel;
  ticks?: SignalTick[];
  tickLength?: number;
  tickWidth?: number;
  headSize?: number;
  /** Zero keeps the ticks, captions and arrowhead without a printed shaft. */
  strokeWidth?: number;
  arrow?: boolean;
  breakAt?: number;
  breakSize?: number;
  breakStyle?: "wave" | "slashes" | "across";
  /** Number of wave cycles and printed span (percent) for a full-width break. */
  breakWaves?: number;
  breakSpan?: number;
  /** Where to cross the perpendicular scale on an open plot. min/max follow changes to its domain. */
  crossAt?: "min" | "max" | number;
  /** In a boxed plot, place this axis on the top or right edge. */
  farSide?: boolean;
  mirrorTicks?: boolean;
  hidden?: boolean;
  reverse?: boolean;
}
/** An independently labelled scale fitted to the same plot rectangle. */
export interface SignalAuxAxis extends Omit<SignalAxis, "unit" | "mirrorTicks" | "crossAt"> {
  id: string;
  axis: "x" | "y";
  /** Distance outside the rectangle. */
  offset?: number;
}
export interface SignalProjection {
  /** Axis coordinate where the projection ends. Defaults to the adjoining axis. */
  to?: number;
  /** Start the dash pattern at the axis so adjacent projections line up. */
  fromAxis?: boolean;
  label?: OffsetLabel;
  strokeWidth?: number;
  dash?: number[];
}
/** Printed focus area attached to a measured point. Offsets and radii are page lengths. */
export interface SignalHighlight {
  rx: number;
  ry: number;
  dx?: number;
  dy?: number;
  angle?: number;
  stroke?: string;
  strokeWidth?: number;
  dash?: number[];
  /** Point the label's leader at the near edge of the area. */
  arrow?: boolean;
}
export interface SignalPointStyle {
  dot?: number;
  dotFill?: string;
  highlight?: SignalHighlight;
  label?: OffsetLabel;
  xGuide?: SignalProjection;
  yGuide?: SignalProjection;
}
export interface SignalProbe extends SignalPointStyle {
  /** Fraction of the time window. The ordinate follows the actual wave. */
  at: number;
}
export interface SignalKnot extends CurveKnot, SignalPointStyle {
  /** Equal data coordinates on the same scale. Link either axis or both. */
  linkX?: string;
  linkY?: string;
  /** The stroke resumes here after a discontinuity. */
  breakBefore?: boolean;
  breakDash?: number[];
  breakWidth?: number;
}
interface SeriesStyle {
  id: string;
  name?: string;
  hideLegend?: boolean;
  label?: OffsetLabel;
  /** Fraction along the ordered intervals, or across the domain for a wave. */
  labelAt?: number;
  strokeWidth?: number;
  dash?: number[];
  stroke?: string;
  fill?: string;
  baseline?: number;
  /** Limit an area fill to values on one side of the baseline within the plot. */
  fillSide?: "above" | "below";
}
export interface SampleTrace extends SeriesStyle {
  kind: "curve";
  /** Bind the stored coordinates to auxiliary scales in their own units. */
  xScale?: string;
  yScale?: string;
  markersOnly?: boolean;
  /** Coordinates and both tangent vectors are expressed in data units. */
  knots: SignalKnot[];
  dot?: number;
  marker?: ComboMarker;
  markerFill?: string;
  markerStroke?: string;
  markerWidth?: number;
}
export interface PeriodicTrace extends SeriesStyle {
  kind: "wave";
  waveform?: "cosine" | "rectified" | "pulse";
  /** A half-sine envelope, zero at both ends of the visible interval. */
  taper?: boolean;
  probes?: SignalProbe[];
  start: number;
  end: number;
  crest: number;
  amplitude: number;
  period: number;
  offset?: number;
  /** Successive periods may attenuate or grow. */
  decay?: number;
}
export type StepJoin = "axis" | "jump" | "solid" | "gap";
export interface StepInterval {
  /** The previous interval supplies the start. */
  end: number;
  value: number;
  /** A ramp starts at this height and reaches value at end. */
  startValue?: number;
  /** Show a reference continuation rather than a measured plateau. */
  dashed?: boolean;
  join?: StepJoin;
  /** Project this height back to the value axis. */
  project?: boolean;
  label?: OffsetLabel;
  tick?: OffsetLabel;
}
export interface StepTrace extends SeriesStyle {
  kind: "steps";
  start: number;
  intervals: StepInterval[];
  join?: StepJoin;
  projectStart?: boolean;
  guideWidth?: number;
  guideDash?: number[];
}
export type SignalTrace = SampleTrace | PeriodicTrace | StepTrace;
/** Data window on the primary scales and a print-space destination.
 * The clipped plot shares all observations, tangents and marker styles. */
export interface SignalInset extends DiagramPoint {
  width: number;
  height: number;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  connector?: "arrow" | "line" | "none";
  bend?: number;
  strokeWidth?: number;
  hideSource?: boolean;
  hideAxes?: boolean;
}
export interface SignalBand {
  axis: "x" | "y";
  start: number;
  end: number;
  lo?: number;
  hi?: number;
  fill?: string;
  label?: OffsetLabel;
}
/** Directly editable piecewise signals, shared axes and periodic functions. */
export interface SignalPlotMark extends DiagramPoint {
  type: "signalPlot";
  name?: string;
  xAxis: SignalAxis;
  yAxis: SignalAxis;
  aux?: SignalAuxAxis[];
  frame?: boolean;
  grid?: FieldGrid;
  origin?: OffsetLabel;
  series: SignalTrace[];
  legend?: SeriesLegend;
  bands?: SignalBand[];
  insets?: SignalInset[];
  /** Optional subject-specific controls. Curve knots remain the source of truth. */
  dataView?: "monthlyRain" | "reactionPath" | "phaseBoundary" | "elevationProfile";
  /** Match the first and last observation to two named map pins in this same group. */
  transect?: {
    from: string;
    to: string;
    series?: string;
    hidden?: boolean;
    stroke?: string;
    strokeWidth?: number;
    dash?: number[];
    solid?: boolean;
  };
  /** Measurement coordinates are local drawing units, as in a statePath. */
  guides?: DiagramGuide<DiagramPoint>[];
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}
