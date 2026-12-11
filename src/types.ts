import type {
  Data, PieTransform, Transforms, Axis, AxisOrient, BaseMark, Encode, EncodeEntry, EncodeEntryName, GroupMark, Legend, Mark,
  LayoutParams, RectEncodeEntry, RowColumn, Scale, Scope, SignalRef, Spec, TextEncodeEntry, Title
} from "vega";

export type TypographyPreset = "kice-print" | {
  preset: "kice-print";
  numberFont?: string | {font: string; metrics: "native" | "print"};
  subscript?: {size?: number; dropEm?: number};
};
export type FigureTypography = TypographyPreset;

export type PlotEdge = "left" | "right" | "top" | "bottom";
export type PlotBounds = Partial<Record<PlotEdge, number | SignalRef>>;
export interface PlotPosition {
  plot: PlotEdge;
  offset?: number;
}
export type FigureCoordinate = number | NonNullable<EncodeEntry["x"]> | PlotPosition;
type PagePosition = number | SignalRef | PlotPosition;
type Channel = "x" | "x2" | "xc" | "y" | "y2" | "yc";

// Vega permits user-defined encoding channels through a string index signature.
// Broaden that signature along with the six position channels, preserving all
// other named channels (e.g. fontSize, text, fill) and their native types.
type PlotEntry<E> = {
  [K in keyof E]: string extends K ? E[K] | PlotPosition : K extends Channel ? E[K] | PlotPosition : E[K];
};
type PlotEncode<E> = {[K in keyof E]: PlotEntry<E[K]>};
type PlotGuideEncode<E> = {
  [K in keyof E]: K extends EncodeEntryName ? PlotEntry<E[K]> : PlotEncode<E[K]>;
};
type ExtendedGuide<G extends Axis | Legend | Title> =
  Omit<G, "encode"> & {encode?: PlotGuideEncode<NonNullable<G["encode"]>>};
type NativeMark<M extends Exclude<Mark, GroupMark>> = M extends Mark
  ? Omit<M, "encode"> & {encode?: PlotEncode<NonNullable<M["encode"]>>} : never;

export type FigureScale<S extends Scale = Scale> = S extends {range?: infer Range}
  ? Omit<S, "range"> & {range?: Range | "plotX" | "plotY" | {band: string}} : S;

export type IntervalEndpoint = {field: string; value?: never} | {value: number; field?: never};
export interface BandSlot {
  scale: string;
  field: string;
}
/** A data interval in one or more nested categorical bands, outermost first. */
export interface IntervalMark extends BaseMark {
  type: "interval";
  orient?: "horizontal" | "vertical";
  band: BandSlot[];
  extent: {scale: string; from?: IntervalEndpoint; to: IntervalEndpoint};
  encode?: Encode<RectEncodeEntry & Partial<Record<Channel | "width" | "height", never>>>;
}

/** Project a data-space endpoint of each interval to a side of the plot. */
export interface IntervalGuideMark {
  type: "intervalGuide";
  name?: string;
  target: string;
  orient?: AxisOrient;
  at?: "start" | "end";
  gap?: number;
  stroke?: string;
  strokeWidth?: number;
  strokeDash?: number[];
  strokeDashOffset?: number;
  tick?: {size: number; strokeWidth?: number};
}

type AnchorPoint = "start" | "center" | "end";
type AnchorOffset = number | SignalRef | {field: string};
type Attachment =
  | {at?: "start" | "end"; gap?: number; padding?: never}
  | {at: "center"; gap?: never; padding?: never};
type PointAnchor = Attachment & {mark: string; bandLevel?: number; dx?: AnchorOffset; dy?: AnchorOffset};
/** Attach a label to another mark in the same group. Distances are in pixels. */
export type TextAnchor = PointAnchor & {alignX?: never; alignY?: never};
export type RectAnchor = PointAnchor & {alignX?: AnchorPoint; alignY?: AnchorPoint} | {
  mark: string; at: "bounds"; padding?: number | Partial<Record<PlotEdge, number>>;
  alignX?: never; alignY?: never; bandLevel?: never; dx?: never; dy?: never; gap?: never;
};
export type FigureAnchor = TextAnchor | RectAnchor;

interface NamedMark {name?: string}
export type FootnoteLine = string | {
  text: string | SignalRef;
  indent?: number; fontSize?: number; wordGap?: number;
};
/** A list of printed notes. A line array keeps an editorial line break within the same note. */
export interface FootnotesMark extends NamedMark {
  type: "footnotes";
  x: PagePosition; y: PagePosition;
  entries: (FootnoteLine | FootnoteLine[])[];
  font?: string; fontSize?: number; lineHeight?: number; wordGap?: number;
  marker?: {font?: string; fontSize?: number; gap?: number; step?: number; dy?: number};
}
interface SourcedMark extends NamedMark {from?: {data: string}}
interface StyledMark extends NamedMark {style?: string | string[]; encode?: Encode<PlotEntry<EncodeEntry>>}
export interface PlotFrameMark extends StyledMark {type: "plotFrame"}
/** One side of the plot, directed right on horizontal axes and up on vertical axes. */
export interface PlotAxisMark extends NamedMark {
  type: "plotAxis";
  orient: PlotEdge;
  /** Positive distances move the complete axis away from the plot. */
  offset?: number;
  /** Signed outward distances in pixels, measured from the plot edges. */
  extend?: {start?: number; end?: number};
  arrow?: boolean | Pick<ArrowheadMark, "name" | "shape" | "length" | "width">;
  stroke?: string;
  strokeWidth?: number;
}
type GuideTicks =
  | {step: number; interior?: boolean; excludeEndpoint?: "min" | "max"; values?: never}
  | {values: "domain" | (number | string)[] | {data: string; field: string}; step?: never; interior?: never; excludeEndpoint?: never};
interface GuideScale {type: "plotGuide"; orient: AxisOrient; scale: string}
export type SinglePlotGuide = GuideScale & GuideTicks & StyledMark & {
  part: "grid" | "ticks" | "labels"; parts?: never; size?: number; gap?: number;
};
interface GuideLayer extends NamedMark {style?: string | string[]; encode?: PlotEntry<EncodeEntry>}
export type PlotGuideMark = SinglePlotGuide | (GuideScale & GuideTicks & {
  name?: never; part?: never;
  parts: {grid?: true | GuideLayer; ticks?: true | (GuideLayer & {size?: number}); labels?: true | (GuideLayer & {gap?: number})};
});

/** The coordinates and source of a series are shared by all of its layers. */
export interface SeriesLayer extends NamedMark {
  style?: string | string[];
  encode?: EncodeEntry & Partial<Record<Channel | "width" | "height" | "text", never>>;
}
export type SeriesPart = true | SeriesLayer;
export interface PlotSeriesMark {
  type: "plotSeries"; name?: never;
  from: {data: string};
  x: FigureCoordinate; y: FigureCoordinate;
  projections?: Partial<Record<PlotEdge, SeriesPart>>;
  line?: SeriesPart;
  points?: SeriesPart;
  labels?: SeriesLayer & {text: NonNullable<TextEncodeEntry["text"]>; at?: "first" | "last"};
}

export type SwatchLegendMark = NamedMark & {
  type: "swatchLegend";
  fillScale: string;
  x: PagePosition;
  y: PagePosition;
  direction?: "horizontal" | "vertical"; step?: number;
  symbol?: {width?: number; height?: number; stroke?: string; strokeWidth?: number};
  label?: {
    name?: string; gap?: number; dy?: number; align?: "left" | "center" | "right";
    font?: string; fontSize?: number; text?: TextEncodeEntry["text"];
  };
} & ({from: {data: string}; field: string} | {from?: never; field?: string});
export interface VerticalTextMark extends NamedMark {
  type: "verticalText";
  text: string;
  x: PagePosition;
  y: PagePosition;
  font?: string; fontSize?: number; lineHeight?: number; wordGap?: number;
  /** Enclose the vertical column in rotated opening and closing parentheses. */
  parentheses?: boolean;
  suffix?: {text: string; fontSize?: number; gap?: number};
}
/** Size the fraction bar from the rendered width of both operands. */
export interface FractionMark extends SourcedMark {
  type: "fraction";
  x: FigureCoordinate;
  y: FigureCoordinate;
  /** Which point of the fraction bar is positioned at x. Defaults to its left end. */
  align?: "left" | "center";
  numerator: string | NonNullable<TextEncodeEntry["text"]>;
  denominator: string | NonNullable<TextEncodeEntry["text"]>;
  font?: string; fontSize?: number; denominatorSize?: number;
  gap?: number; denominatorGap?: number; padding?: number; strokeWidth?: number;
}
interface PatternMark extends NamedMark {
  targets: string[];
  where?: {field: string; equal: string | number | boolean | null};
}
export interface StippleMark extends PatternMark {
  type: "stipple";
  spacing?: number | {x: number; y: number};
  /** In phase expressions datum is the target rectangle’s x, y, width and height. */
  phase?: {x?: number | SignalRef; y?: number | SignalRef};
  origin?: "target" | "group";
  stagger?: boolean;
  radius?: number;
  fill?: string;
}
export interface HatchMark extends PatternMark {
  type: "hatch";
  /** Rising angle in degrees from horizontal. Spacing is measured along x. */
  angle?: number;
  spacing?: number;
  /** Horizontal phase in pixels, or a field on the target datum. Missing phases default to zero. */
  phase?: number | {field: string};
  stroke?: string; strokeWidth?: number;
}
export interface AxisBreakMark extends SourcedMark {
  type: "axisBreak";
  orient?: "horizontal" | "vertical";
  start: FigureCoordinate;
  end: FigureCoordinate;
  at: FigureCoordinate;
  cycles?: number; phase?: number; amplitude?: number; gap?: number;
  strokeWidth?: number; stroke?: string; paper?: string;
}
export interface ArrowheadMark extends SourcedMark {
  type: "arrowhead";
  x: FigureCoordinate;
  y: FigureCoordinate;
  /** A cardinal direction or a clockwise angle in degrees from up. */
  direction?: "up" | "right" | "down" | "left" | number | SignalRef | {field: string};
  shape?: "straight" | "curved"; width?: number; length?: number; fill?: string;
}

export interface PolarPie extends PieTransform {
  as?: [string, string];
  polar: {
    x: AnchorOffset; y: AnchorOffset; radius: AnchorOffset;
    angleAs?: string;
    anchors: {at?: AnchorOffset; as: [string, string]}[];
  };
}
type FigureData<D extends Data = Data> = D extends Data
  ? Omit<D, "transform"> & {transform?: (Transforms | PolarPie)[]} : never;

export interface FigureScope extends Omit<Scope, "marks" | "scales" | "axes" | "legends" | "title" | "layout"> {
  layout?: SignalRef | (LayoutParams & {center?: boolean | SignalRef | RowColumn<boolean>});
  data?: FigureData[];
  plot?: PlotBounds;
  scales?: FigureScale[];
  axes?: ExtendedGuide<Axis>[];
  legends?: ExtendedGuide<Legend>[];
  title?: string | ExtendedGuide<Title>;
  marks?: FigureMark[];
}
export interface FigureGroupMark extends FigureScope, Omit<GroupMark, keyof Scope | "encode"> {
  encode?: PlotEncode<NonNullable<GroupMark["encode"]>>;
}
export type FigureRectMark = NativeMark<Extract<Mark, {type: "rect"}>> & {anchor?: RectAnchor};
export type FigureTextMark = NativeMark<Extract<Mark, {type: "text"}>> & {anchor?: TextAnchor};
export type FigureMark = NativeMark<Exclude<Mark, {type: "group" | "text" | "rect"}>> |
  FigureGroupMark | FigureTextMark | FigureRectMark | FootnotesMark |
  IntervalMark | IntervalGuideMark | PlotSeriesMark | PlotAxisMark | PlotFrameMark | PlotGuideMark | SwatchLegendMark | VerticalTextMark |
  FractionMark | HatchMark | StippleMark | AxisBreakMark | ArrowheadMark;

/** A v1 authoring document, with shared plot geometry and recursive Vega groups. */
export type FigureSpec = Omit<Spec, keyof Scope | "encode" | "width" | "height"> & FigureScope & {
  figureVersion: 1;
  typography?: TypographyPreset;
  encode?: PlotEncode<NonNullable<Spec["encode"]>>;
} & ({page: {width: number; height: number}; width?: never; height?: never} |
     {page?: never; width?: Spec["width"]; height?: Spec["height"]});
