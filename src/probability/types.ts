import type {DiagramPoint, DiagramAnnotation} from "../graphics/diagram-types.js";
export const tokenKinds = ["card", "tile", "ball", "coin", "die", "seat", "chair"] as const;
export const shades = ["white", "pale", "silver", "gray", "ink"] as const;
export const borders = ["plain", "frame", "stud", "wave"] as const;
export const layouts = ["grid", "loose", "ring"] as const;
export const vessels = ["none", "bag", "box", "table"] as const;
export type TokenKind = (typeof tokenKinds)[number];
export type Shade = (typeof shades)[number];
export type Border = (typeof borders)[number];

/** Local offsets are applied after layout. Dragging a card never discards its
 * text, order, face or the shared row and column guides. */
export interface Token {
  text?: string;
  caption?: string;
  dx?: number;
  dy?: number;
  angle?: number;
  back?: boolean;
  shade?: Shade;
  size?: number;
  fontSize?: number;
}
export interface KitIndex {
  text: string;
  dx?: number;
  dy?: number;
}
export interface ProbabilityKitMark extends DiagramPoint {
  type: "probabilityKit";
  name?: string;
  kind: TokenKind;
  items: Token[];
  layout?: (typeof layouts)[number];
  container?: (typeof vessels)[number];
  /** Outer size of a pouch, the front of a bin or the table. */
  width?: number;
  height?: number;
  depthX?: number;
  depthY?: number;
  label?: string;
  labelX?: number;
  labelY?: number;
  labelSize?: number;
  columns?: number;
  gapX?: number;
  gapY?: number;
  /** Horizontal shift per row, e.g. rows of balls in oblique projection. */
  skew?: number;
  centerLast?: boolean;
  offsetX?: number;
  offsetY?: number;
  size: number;
  aspect?: number;
  border?: Border;
  frameFill?: string;
  corner?: number;
  shadow?: number;
  flip?: boolean;
  strokeWidth?: number;
  tokenStroke?: number;
  fontSize?: number;
  radius?: number;
  start?: number;
  squash?: number;
  /** The rows and columns use independent arrays of editable captions. */
  rowLabels?: KitIndex[];
  columnLabels?: KitIndex[];
  indexSize?: number;
  leading?: number;
  arrowLength?: number;
  arrowGap?: number;
  captionGap?: number;
  /** Up, left and right faces. */
  faces?: [number, number, number];
  year?: string;
  annotations?: DiagramAnnotation[];
}
export type Kit = ProbabilityKitMark;
export type P = DiagramPoint;
