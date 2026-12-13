import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";

/** Numerical coordinates share a scale across all rows. Named sites and row
 * boundaries stay attached when the underlying feature moves. */
export type StripAnchor = number | string | {edge: number};
export interface StripBand {
  end: number;
  fill?: string;
  /** A second colour creates a cylindrical highlight. */
  highlight?: string;
  /** The gap and separator precede this band. */
  gap?: number;
  divider?: "line" | "dashed" | "none";
  label?: OffsetLabel;
}
export interface StripEnd {
  length: number;
  turns: number;
  height?: number;
}
export interface StripRow {
  id: string;
  y: number;
  start?: number;
  height: number;
  style?: "bar" | "tube" | "arrow" | "axis";
  strokeWidth?: number;
  head?: number;
  cap?: number;
  face?: "left" | "right";
  bands: StripBand[];
  /** Vertical offsets for two cubic controls and the right end. */
  curve?: {out: number; in: number; end: number};
  left?: StripEnd;
  right?: StripEnd;
  rungs?: {row: string; count: number; width?: number};
  /** Link to a result. Its start follows the end of this row. */
  output?: {
    gap?: number;
    dy?: number;
    length: number;
    strokeWidth?: number;
    headSize?: number;
    headWidth?: number;
    label?: OffsetLabel;
    target?: OffsetLabel;
  };
  label?: OffsetLabel;
}
export interface StripSite {
  id: string;
  row: string;
  at: number;
  radius?: number;
  tick?: number;
  dash?: number[];
  strokeWidth?: number;
  /** Distance from the chosen edge to the pointer tail. */
  arrowFrom?: "top" | "bottom";
  /** Readouts share this position, but can be switched per row. */
  reading?: {width: number; fill?: string; rows: string[]};
  arrow?: number;
  head?: number;
  label?: OffsetLabel;
  caption?: OffsetLabel;
}
export interface StripSpan {
  row: string;
  from: StripAnchor;
  to: StripAnchor;
  side: "top" | "bottom";
  style?: "brace" | "square" | "dimension";
  gap?: number;
  depth?: number;
  extension?: number;
  dash?: number[];
  inset?: number;
  strokeWidth?: number;
  label?: OffsetLabel;
}
export interface IntervalStripMark extends DiagramPoint {
  type: "intervalStrip";
  name?: string;
  unit: number;
  rows: StripRow[];
  sites?: StripSite[];
  spans?: StripSpan[];
  envelope?: {rx: number; ry: number; strokeWidth?: number; label?: OffsetLabel};
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}
