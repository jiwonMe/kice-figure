import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";
export type LegendSymbol =
  | "dot"
  | "cross"
  | "plus"
  | "circle"
  | "square"
  | "diamond"
  | "triangle"
  | "line"
  | "wave"
  | "arrow"
  | "into"
  | "out"
  | "clockwise"
  | "counterclockwise";
export interface SymbolEntry {
  id: string;
  symbol: LegendSymbol;
  text: string;
  size?: number;
  strokeWidth?: number;
  fill?: string;
  dash?: number[];
  fontSize?: number;
  /** Optional math at the start of the description, such as an italic plane name. */
  prefix?: string;
  mathSize?: number;
}
export interface SymbolLegendMark extends DiagramPoint {
  type: "symbolLegend";
  name?: string;
  entries: SymbolEntry[];
  /** Position of the first symbol is (x,y); other rows flow around multiline text. */
  fontSize?: number;
  strokeWidth?: number;
  leading?: number;
  spacing?: number;
  indent?: number;
  separator?: string;
  separatorAt?: number;
  horizontal?: boolean;
  annotations?: DiagramAnnotation[];
}
