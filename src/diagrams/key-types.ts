import type {RouteStroke} from "../graphics/route-stroke.js";
import type {InkPattern} from "../drawing/pattern-motifs.js";
import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";
export type LegendSymbol =
  | "document"
  | "choiceArrows"
  | "letters"
  | "sequence"
  | "dot"
  | "capital"
  | "cross"
  | "plus"
  | "circle"
  | "square"
  | "swatch"
  | "region"
  | "star"
  | "diamond"
  | "triangle"
  | "line"
  | "wave"
  | "arrow"
  | "into"
  | "out"
  | "clockwise"
  | "counterclockwise";
export interface SymbolEntry extends RouteStroke {
  id: string;
  symbol: LegendSymbol;
  text: string;
  /** Two numbered discs and a range sign, used in annotated journeys. */
  firstBadge?: string;
  coreRatio?: number;
  letters?: string;
  lastBadge?: string;
  size?: number;
  height?: number;
  arrow?: "start" | "end" | "both";
  headSize?: number;
  headWidth?: number;
  pattern?: InkPattern;
  strokeWidth?: number;
  fill?: string;
  fillOpacity?: number;
  stroke?: string;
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
  title?: string;
  frame?: {titleOnBorder?: boolean; paddingX?: number; paddingY?: number; fill?: string; strokeWidth?: number};
  annotations?: DiagramAnnotation[];
}
