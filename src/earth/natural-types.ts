import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import type {InkPattern} from "../graphics/diagram-pattern.js";
export type NaturalKind = "conifer" | "broadleaf" | "shrub" | "mountain" | "grain" | "mineral";
export interface NaturalSymbol extends DiagramPoint {
  id: string;
  kind: NaturalKind;
  group?: string;
  width: number;
  height: number;
  angle?: number;
  /** Fraction of a tree's height covered by foliage. */
  crown?: number;
  /** Irregularity of the outline, 0..1. */
  variation?: number;
  seed?: number;
  /** Measured grain vertices in half-width and half-height units. */
  outline?: [number, number][];
  /** Cleavage lines of a mineral. */
  cleavage?: boolean;
  repeat?: {count: number; dx: number; dy: number};
  strokeWidth?: number;
  fill?: string;
  stroke?: string;
  pattern?: InkPattern;
  label?: OffsetLabel;
}
export interface NaturalSymbolsMark extends DiagramPoint {
  type: "naturalSymbols";
  name?: string;
  items: NaturalSymbol[];
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}
