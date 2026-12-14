import type {StudyArea} from "../../graphics/study-area.js";
import type {CurveKnot} from "../../graphics/cubic.js";
import type {DiagramPoint as Point, DiagramAnnotation} from "../../graphics/diagram-types.js";
import type {OffsetLabel} from "../../graphics/diagram-label.js";

export interface SurveyBounds {
  /** Limits of a regularly spaced grid of geographic samples, WGS84. */
  west: number;
  south: number;
  east: number;
  north: number;
  source?: string;
  credit?: string;
  notice?: string;
  /** Editorial label positions, snapped to an existing contour of the cited level. */
  tags?: {lon: number; lat: number; value: number; angle?: number; haloWidth?: number}[];
}

/** Retained source sheet. Generated contours become ordinary editable curves.
 * Expanded sheets only regenerate when the author requests it. */
export interface ObservationGrid {
  geo?: SurveyBounds;
  /** Generate once when opening an unexpanded source sheet. */
  generate?: boolean;
  /** Optional generalisation for dense terrain surveys. Distances in sample cells. */
  tolerance?: number;
  minSpan?: number;
  majorWeight?: number;
  hatchLength?: number;
  hatchSpacing?: number;
  values: number[][];
  step: number;
  start?: number;
  majorEvery?: number;
  smooth?: boolean;
  hollows?: boolean;
  unit?: string;
  labels?: "auto" | "major" | "none" | "tags";
}
export interface ContourLine {
  /** Present while this curve belongs to the retained grid. */
  gridLevel?: number;
  id: string;
  /** An editable printed value, including sign, decimals or unit. */
  value?: string;
  /** Arc-length fractions. An empty list hides the number. */
  labels?: number[];
  follow?: boolean;
  /** Fixed degrees clockwise, when not aligned to the tangent. */
  angle?: number;
  /** Printed number position relative to its attachment. */
  dx?: number;
  dy?: number;
  fontSize?: number;
  knots: CurveKnot[];
  closed?: boolean;
  /** Interpolate unspecified tangents between successive observations. */
  smooth?: boolean;
  strokeWidth?: number;
  stroke?: string;
  haloWidth?: number;
  fill?: string;
  dash?: number[];
  /** Short fall lines point inward on a closed depression. */
  hachures?: {length: number; spacing: number; reverse?: boolean; strokeWidth?: number};
}

export type SiteLocation = Point | {line: string; at: number};
export interface ContourSite {
  id: string;
  position: SiteLocation;
  symbol?: "dot" | "summit";
  radius?: number;
  label?: OffsetLabel;
}
export interface FieldScale extends Point {
  width: number;
  text: string;
  boxed?: boolean;
  style?: "bar" | "split";
  below?: boolean;
  hideZero?: boolean;
  alignValue?: boolean;
  fontSize?: number;
  strokeWidth?: number;
}
export interface FieldNorth extends Point {
  height: number;
  width?: number;
  paddingX?: number;
  boxed?: boolean;
  angle?: number;
  strokeWidth?: number;
}
export interface IsolineMapMark extends Point {
  type: "isolineMap";
  name?: string;
  width: number;
  height: number;
  frameWidth?: number;
  fontSize?: number;
  strokeWidth?: number;
  /** Value increment when adding the next curve. */
  interval?: number;
  follow?: boolean;
  gap?: number;
  grid?: ObservationGrid;
  lines: ContourLine[];
  stations?: ContourSite[];
  areas?: StudyArea[];
  north?: FieldNorth;
  scaleBar?: FieldScale;
  annotations?: DiagramAnnotation[];
}
