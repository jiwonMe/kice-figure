import type {DiagramPoint as Point, DiagramAnnotation} from "../graphics/diagram-types.js";

export const plateTools = ["label", "leader", "point", "line", "arrow", "dimension", "ellipse", "box"] as const;
export const plateTips = ["none", "dot", "ring", "open", "filled"] as const;
export type PlateTool = (typeof plateTools)[number];
export type PlateTip = (typeof plateTips)[number];

/** Coordinates are fractions of the image's width and height. Outside captions
 * may extend into the surrounding paper. Ink weights and text use page units. */
type Caption = {
  text: string;
  fontSize?: number;
  font?: "kice:gothic" | "kice:serif" | "kice:math";
  italic?: boolean;
  frame?: "none" | "rect" | "circle" | "round";
};
type Lettering = Point & {kind: "label"} & Caption;
type Leader = {kind: "leader"; a: Point; b: Point; via?: Point; curve?: boolean; tip?: PlateTip} & Caption;
type Ruler = {kind: "dimension"; a: Point; b: Point; offset?: number} & Caption;
type Line = {
  kind: "line" | "arrow";
  a: Point;
  b: Point;
  via?: Point;
  curve?: boolean;
  tip?: PlateTip;
  double?: boolean;
};
type Focus = {kind: "box" | "ellipse"; a: Point; b: Point; fill?: string};
type Dot = Point & {kind: "point"; hollow?: boolean};
/** For leaders a is the target and b is the caption centre. For arrows the
 * arrowhead is at b. The leader's text-side contact is computed on every edit. */
export type PlateNote = (Lettering | Leader | Ruler | Line | Focus | Dot) & {
  strokeWidth?: number;
  stroke?: string;
  dash?: number[];
  size?: number;
  halo?: number;
  hidden?: boolean;
  locked?: boolean;
};
export interface BitmapPlateMark extends Point {
  type: "bitmapPlate";
  name?: string;
  /** Self-contained data URL, never an API response URL, request or credential. */
  url: string;
  width: number;
  height: number;
  opacity?: number;
  fontSize?: number;
  strokeWidth?: number;
  notes: PlateNote[];
  annotations?: DiagramAnnotation[];
}
