import type {CurveKnot} from "../../graphics/cubic.js";
import type {DiagramPoint as Point, DiagramAnnotation} from "../../graphics/diagram-types.js";
import type {OffsetLabel} from "../../graphics/diagram-label.js";

export interface ContourLine {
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
  fill?: string;
  dash?: number[];
  /** Short fall lines point inward on a closed depression. */
  hachures?: {length: number; spacing: number; reverse?: boolean; strokeWidth?: number};
}

export type SiteLocation = Point | {line: string; at: number};
export interface ContourSite {
  id: string;
  position: SiteLocation;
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
  lines: ContourLine[];
  stations?: ContourSite[];
  north?: FieldNorth;
  scaleBar?: FieldScale;
  annotations?: DiagramAnnotation[];
}
