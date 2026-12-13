import type {StrataMark} from "./strata-types.js";
export type {InkKind, InkPattern} from "./pattern-motifs.js";
export type {StampKind, PatternStamp} from "./pattern-tile.js";
export type * from "./strata-types.js";
import type {TrajectoryMark} from "./trajectory-types.js";
export type * from "./trajectory-types.js";
import type {NumberLineMark} from "./number-line-types.js";
export type * from "./number-line-types.js";
import type {ColumnChartMark} from "./column-types.js";
export type * from "./column-types.js";
import type {InclineTrackMark} from "./incline-types.js";
export type * from "./incline-types.js";
import type {DrawingGuideMark} from "./guide-types.js";
export type * from "./guide-types.js";
import type {WindFieldMark} from "./wind-types.js";
export type * from "./wind-types.js";
import type {GlasswareMark} from "./glass-types.js";
export type * from "./glass-types.js";
import type {NaturalSymbolsMark} from "./natural-types.js";
export type * from "./natural-types.js";
import type {PeriodChartMark} from "./period-types.js";
export type * from "./period-types.js";
import type {ParticleSceneMark} from "./particle-types.js";
export type * from "./particle-types.js";
import type {OrbitalBoxesMark} from "./spin-types.js";
export type * from "./spin-types.js";
import type {PointCloudMark} from "./cloud-types.js";
export type * from "./cloud-types.js";
import type {RadialDiagramMark} from "./radial-types.js";
export type * from "./radial-types.js";
import type {TetrahedralNetMark} from "./tetra-types.js";
export type * from "./tetra-types.js";
import type {LatticeNetworkMark} from "./lattice-types.js";
export type * from "./lattice-types.js";
import type {CrystalCellMark} from "./crystal-types.js";
export type * from "./crystal-types.js";
import type {FlowDiagramMark} from "./flow-types.js";
export type * from "./flow-types.js";
import type {IntervalStripMark} from "./strip-types.js";
export type * from "./strip-types.js";
import type {ChromosomeSetMark} from "./chromosome-types.js";
export type * from "./chromosome-types.js";
import type {NerveDiagramMark} from "./nerve-types.js";
export type * from "./nerve-types.js";
import type {PendulumMark} from "./pendulum-types.js";
export type * from "./pendulum-types.js";
import type {RailCircuitMark} from "./rail-types.js";
export type * from "./rail-types.js";
import type {SignalPlotMark} from "./signal-types.js";
export type * from "./signal-types.js";
import type {SymbolLegendMark} from "./key-types.js";
export type * from "./key-types.js";
import type {InductionLoopMark} from "./induction-types.js";
export type * from "./induction-types.js";
import type {FieldLinesMark} from "./flux-types.js";
export type * from "./flux-types.js";
import type {ManometerMark} from "./manometer-types.js";
export type * from "./manometer-types.js";
import type {ContourDrawingMark} from "./contour-types.js";
export type * from "./contour-types.js";
import type {ApparatusSceneMark} from "./apparatus-types.js";
export type * from "./apparatus-types.js";
import type {StatePathMark} from "./state-types.js";
export type * from "./state-types.js";
import type {OceanWaveMark} from "./ocean-types.js";
export type * from "./ocean-types.js";
import type {WavefrontMark} from "./wave-types.js";
export type * from "./wave-types.js";
import type {FringePatternMark} from "./fringe-types.js";
export type * from "./fringe-types.js";
import type {OpticalBenchMark} from "./bench-types.js";
export type * from "./bench-types.js";
import type {RayDiagramMark} from "./ray-types.js";
export type * from "./ray-types.js";
import type {MotionTrackMark} from "./motion-types.js";
export type * from "./motion-types.js";
import type {SpectrumMark} from "./spectrum-types.js";
export type * from "./spectrum-types.js";
import type {EnergyLevelsMark} from "./energy-types.js";
export type * from "./energy-types.js";
import type {FieldDiagramMark} from "./field-types.js";
export type * from "./field-types.js";
import type {OrbitSystemMark} from "./orbit-types.js";
export type * from "./orbit-types.js";
import type {VesselSystemMark} from "./vessel-types.js";
export type * from "./vessel-types.js";
import type {PedigreeMark} from "./pedigree.js";
export type {PedigreeMark, PedigreeSymbol, PedigreeFamily, PedigreeMember} from "./pedigree.js";
import type {CircuitMark} from "./circuit-types.js";
export type * from "./circuit-types.js";
export type * from "./diagram-types.js";
import type {KoreaMapMark} from "./korea-map.js";
export type {KoreaMapMark,KoreaView,KoreaInset,KoreaScaleBar} from "./korea-map.js";
export type {MapRegion, MapClasses} from "./map-regions.js";
import type {WorldMapMark} from "./world-map.js";
export type {WorldMapMark, MapPin} from "./world-map.js";
import type {BarSeriesMark} from "./bar-series.js";
import type {SarcomereMark, LocusTrackMark, CladogramMark} from "./living-types.js";
import type {MoleculeMark, ElectronShellMark, PlateauSeriesMark} from "./chemistry-types.js";
import type {TableMark} from "./table-types.js";
import type {NodeLinkMark} from "./network-types.js";
import type {
  Data, Gradient, PieTransform, Transforms, Axis, AxisOrient, BaseMark, Encode, EncodeEntry, EncodeEntryName, GroupMark, Legend, Mark,
  LayoutParams, RectEncodeEntry, RowColumn, Scale, Scope, SignalRef, Spec, TextEncodeEntry, Title
} from "vega";

export type {BarSeriesMark, BarComponent} from "./bar-series.js";
export type * from "./living-types.js";
export type * from "./chemistry-types.js";
export type * from "./table-types.js";
export type * from "./network-types.js";

export type TypographyPreset = "kice-print" | {
  preset: "kice-print";
  gothicFont?: string;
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
  /** Label the unextended start of the axis; dx and dy are offsets from that corner. */
  origin?: boolean | {name?: string; style?: string | string[]; dx?: number; dy?: number; font?: string; fontSize?: number};
  /** Title anchored to the extended end of the axis, in pixels from its tip. */
  title?: {text: string; name?: string; style?: string | string[]; dx?: number; dy?: number;
    font?: string; fontSize?: number; lineHeight?: number; align?: "left" | "center" | "right"};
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
  parts: {brackets?: true | (GuideLayer & {gap?: number; size?: number; inset?: number});
    dividers?: true | (GuideLayer & {size?: number}); grid?: true | GuideLayer; ticks?: true | (GuideLayer & {size?: number}); labels?: true | (GuideLayer & {gap?: number})};
});

/** The coordinates and source of a series are shared by all of its layers. */
export interface SeriesLayer extends NamedMark {
  style?: string | string[];
  encode?: EncodeEntry & Partial<Record<Channel | "width" | "height" | "text", never>>;
}
export type SeriesPart = true | SeriesLayer;
export type ProjectionPart = true | (SeriesLayer & {
  /** Select axis values and, optionally, just one observation per value. */
  values?: (string | number)[];
  reduce?: "min" | "max";
});
export interface PlotSeriesMark {
  type: "plotSeries"; name?: never;
  from: {data: string};
  /** A string binds the same-named scale and data field. */
  x: FigureCoordinate | string; y: FigureCoordinate | string;
  projections?: Partial<Record<PlotEdge, ProjectionPart>>;
  line?: SeriesPart;
  points?: SeriesPart;
  labels?: SeriesLayer & {text: NonNullable<TextEncodeEntry["text"]>; at?: "first" | "last"};
}

export interface TimelineMark extends NamedMark {
  type: "timeline"; from: {data: string}; label: {field: string};
  x?: {scale: string; field: string};
  inset?: {start: number; end: number};
  intervals?: boolean | string[];
  fontSize?: number; intervalFontSize?: number; lineHeight?: number;
  labelGap?: number; labelDy?: number; intervalDy?: number;
  fill?: string | Gradient; strokeWidth?: number;
}
export interface DiagramSet {
  name: string; x: number; y: number; rx: number; ry: number; angle?: number; step?: number; phase?: number; titleAngle?: number;
}
export interface DiagramRegion {
  members: string[]; label?: string; description?: string; angles?: number[]; dx?: number; dy?: number;
  /** Extra lines and circled identifiers anchored to the exact region. */
  notes?: import("./diagram-label.js").OffsetLabel[];
}
export interface SetDiagramMark extends NamedMark {
  type: "setDiagram"; sets: DiagramSet[]; regions: DiagramRegion[];
  x?: number; y?: number; annotations?: import("./diagram-types.js").DiagramAnnotation[];
  titles?: {fontSize?: number; padding?: number; dy?: number};
  legend?: {x: number; y: number; width: number; title?: string; fontSize?: number; titleSize?: number;
    rowHeight?: number; firstBaseline?: number; inset?: number; bottomPadding?: number;
    columns?: {separator?: number; description?: number}; membershipLabels?: boolean; titlePadding?: number};
  hatchStep?: number; hatchWidth?: number; strokeWidth?: number;
  fontSize?: number; labelPadding?: number;
}
type WaveParameter = number | SignalRef;
export interface PointLinksMark extends NamedMark {
  type:"pointLinks"; target:string; startGap?:number; endGap?:number; stroke?:string; strokeWidth?:number;
  head?:Pick<ArrowheadMark,"width"|"length"|"shape">;
}
export interface CrossingsTransform {
  type:"crossings"; x:string; fields:[string,string]; as:[string,string];
}
export interface WaveTransform {
  type: "wave"; start: WaveParameter; end: WaveParameter; period: WaveParameter;
  amplitude?: WaveParameter; offset?: WaveParameter; phase?: WaveParameter; as: [string, string];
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
  font?: string; fill?: string; fontSize?: number; lineHeight?: number; wordGap?: number;
  /** Keep selected words horizontal within the vertical column. */
  keepTogether?: string[];
  /** Enclose the vertical column in rotated opening and closing parentheses. */
  parentheses?: boolean;
  suffix?: {text: string; font?: string; fontSize?: number; gap?: number};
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
  font?: string; fill?: string; fontSize?: number; denominatorSize?: number;
  gap?: number; denominatorGap?: number; padding?: number; strokeWidth?: number;
}
interface PatternMark extends NamedMark {
  targets: string[];
  where?: {field: string; equal: string | number | boolean | null};
}
export interface SectorPatternMark extends NamedMark {
  type: "sectorPattern";
  from: {data: string};
  radius: number | SignalRef;
  startAngle?: string;
  endAngle?: string;
  where?: PatternMark["where"];
  pattern: NonNullable<import("./bar-series.js").BarComponent["pattern"]>;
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
  origin?: "edge" | "group";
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

/** Axonometric projection of three binary or normalized qualitative criteria. */
export interface OrdinalCubeMark {
  type: "ordinalCube";
  name?: string;
  x: number; y: number; size: number;
  depthX?: number; depthY?: number; fontSize?: number;
  originLabel?: "center" | "after";
  from: {data: string};
  xField: string; yField: string; zField: string; labelField: string;
  dxField?: string; dyField?: string;
  legend?: {
    x: number; y: number; width: number; height?: number;
    criteria: {x: string; y: string; z: string};
    fontSize?: number; lineHeight?: number; indent?: number;
    padding?: number; paddingY?: number; rowGap?: number; justify?: boolean;
  };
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
  ? Omit<D, "transform"> & {transform?: (Transforms | PolarPie | WaveTransform | CrossingsTransform)[]} : never;

export interface FigureScope extends Omit<Scope, "data" | "marks" | "scales" | "axes" | "legends" | "title" | "layout"> {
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
/** Locked layers remain visible as alignment targets but ignore edits on the canvas. */
export type FigureMark = {locked?: boolean} & (NativeMark<Exclude<Mark, {type: "group" | "text" | "rect"}>> |
  FigureGroupMark | FigureTextMark | FigureRectMark | FootnotesMark |
  IntervalMark | IntervalGuideMark | PlotSeriesMark | PlotAxisMark | PlotFrameMark | PlotGuideMark | SwatchLegendMark | VerticalTextMark |
  ColumnChartMark | NumberLineMark | TrajectoryMark | StrataMark | InclineTrackMark | DrawingGuideMark | WindFieldMark | GlasswareMark | NaturalSymbolsMark | PeriodChartMark | ParticleSceneMark | OrbitalBoxesMark | PointCloudMark | RadialDiagramMark | TetrahedralNetMark | LatticeNetworkMark | CrystalCellMark | FlowDiagramMark | IntervalStripMark | ChromosomeSetMark | NerveDiagramMark | PendulumMark | RailCircuitMark | SignalPlotMark | SymbolLegendMark | InductionLoopMark | FieldLinesMark | ManometerMark | ContourDrawingMark | ApparatusSceneMark | StatePathMark | OceanWaveMark | WavefrontMark | FringePatternMark | OpticalBenchMark | RayDiagramMark | MotionTrackMark | SpectrumMark | EnergyLevelsMark | FieldDiagramMark | OrbitSystemMark | VesselSystemMark | PedigreeMark | CircuitMark | KoreaMapMark | WorldMapMark | BarSeriesMark | SectorPatternMark | NodeLinkMark | TableMark | PlateauSeriesMark | MoleculeMark | ElectronShellMark | SarcomereMark | LocusTrackMark | CladogramMark | PointLinksMark | OrdinalCubeMark | TimelineMark | SetDiagramMark | FractionMark | HatchMark | StippleMark | AxisBreakMark | ArrowheadMark);

/** A v1 authoring document, with shared plot geometry and recursive Vega groups. */
export type FigureSpec = Omit<Spec, keyof Scope | "encode" | "width" | "height"> & FigureScope & {
  figureVersion: 1;
  typography?: TypographyPreset;
  encode?: PlotEncode<NonNullable<Spec["encode"]>>;
} & ({page: {width: number; height: number}; width?: never; height?: never} |
     {page?: never; width?: Spec["width"]; height?: Spec["height"]});
