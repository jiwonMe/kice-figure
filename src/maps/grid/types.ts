import type {DiagramAnnotation, DiagramPoint} from "../../graphics/diagram-types.js";
import type {ContourLine} from "../../earth/isoline/types.js";

export const gridFills = ["", "gray", "light", "black", "hatch", "lines", "cross"] as const;
export type GridFill = (typeof gridFills)[number];
export type GridSymbol = Exclude<GridFill, ""> | "white" | "dot" | "target" | "road";
export type GridKey = {symbol: GridSymbol; text: string};
/** Continuous grid coordinates. (0,0) is top left, (.5,.5) is the centre of the first cell. */
export type GridDot = {c: number; r: number};
export interface GridPanel {
  title?: string;
  /** Override the gap immediately before this panel. */
  gap?: number;
  unit?: string;
  values?: (number | string)[][];
  fills?: GridFill[][];
  dots?: GridDot[];
  /** Same editable isolines, with knot positions and tangent vectors in cells. */
  contours?: ContourLine[];
  key?: GridKey[];
  keyX?: number;
  keyGap?: number;
}
export interface GridMapMark extends DiagramPoint {
  type: "gridMap";
  name?: string;
  rows: number;
  columns: number;
  cellWidth: number;
  cellHeight?: number;
  panels: GridPanel[];
  gap?: number;
  targets?: GridDot[];
  /** x separates columns, y separates rows. "at" counts complete cells before the road. */
  road?: {axis: "x" | "y"; at: number; width?: number};
  scale?: {text: string; panel?: number; side?: "left" | "right"; arrows?: boolean; offset?: number; fontSize?: number};
  legend?: GridKey[];
  legendGap?: number;
  fontSize?: number;
  titleSize?: number;
  titleGap?: number;
  unitSize?: number;
  keySize?: number;
  dotRadius?: number;
  targetRadius?: number;
  hatchSpacing?: number;
  strokeWidth?: number;
  gridWidth?: number;
  annotations?: DiagramAnnotation[];
}
export const maxGridSide = 24,
  maxPanels = 8,
  maxGridDots = 512;
