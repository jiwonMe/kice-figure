import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";

export type NumberPointKind = "dot" | "open" | "tick" | "minor";
export interface NumberPoint {
  at: number;
  kind?: NumberPointKind;
  /** Radius for a marker, full length for a tick. */
  size?: number;
  side?: "before" | "after" | "both";
  strokeWidth?: number;
  label?: OffsetLabel;
}
export type NumberSpanKind = "interval" | "bars" | "bracket" | "box" | "arrows";
export interface NumberSpan {
  from: number;
  to: number;
  /** Signed distance from the spine. Positive is below a horizontal scale or right of a vertical one. */
  offset: number;
  kind?: NumberSpanKind;
  thickness?: number;
  strokeWidth?: number;
  fill?: string;
  start?: "open" | "dot" | "none";
  end?: "open" | "dot" | "none";
  label?: OffsetLabel;
  /** A narrow source interval drawn at a larger width on a separate row. */
  zoom?: {from: number; to: number; offset: number; dash?: number[]};
}
export interface NumberLineMark extends DiagramPoint {
  type: "numberLine";
  name?: string;
  length: number;
  vertical?: boolean;
  min?: number;
  max: number;
  /** When true the domain, point positions and span limits are base-ten exponents. */
  powers?: boolean;
  arrow?: "none" | "end" | "both";
  headSize?: number;
  cap?: number;
  title?: OffsetLabel;
  origin?: OffsetLabel;
  points?: NumberPoint[];
  spans?: NumberSpan[];
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}
