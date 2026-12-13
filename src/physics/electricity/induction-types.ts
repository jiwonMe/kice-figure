import type {DiagramAnnotation, DiagramPoint} from "../../graphics/diagram-types.js";
import type {OffsetLabel} from "../../graphics/diagram-label.js";

export type FrameSide = "top" | "right" | "bottom" | "left";
export type LoopSide = FrameSide | "inset" | "stepTop" | "stepBottom" | "arc" | "return" | "start" | "end" | "center";
export interface LoopSite {
  /** Along an edge from left to right or from top to bottom. Arcs follow the sweep. */
  edge: LoopSide;
  at?: number;
}
export type ConductorShape =
  | {
      kind: "frame";
      width: number;
      height: number;
      notch?: {depth: number; top: number; bottom: number};
      sensor?: {at?: number; width: number; height: number; text: string; label?: OffsetLabel};
    }
  | {kind: "sector"; radius: number; sweep: number; returnRadius?: number}
  | {kind: "ring"; radius: number};
export interface LoopMeasure {
  side: FrameSide;
  /** Positive offsets are outward. */
  distance: number;
  extension?: number;
  headSize?: number;
  strokeWidth?: number;
  label?: OffsetLabel;
  curved?: boolean;
}
export interface LoopMotion {
  /** Defaults to the material point. */
  site?: LoopSite;
  angle: number;
  gap?: number;
  length: number;
  headSize?: number;
  label?: OffsetLabel;
  strokeWidth?: number;
}
export interface LoopRotation {
  radius: number;
  start: number;
  sweep: number;
  strokeWidth?: number;
  headSize?: number;
  label?: OffsetLabel;
}
export interface LoopPose extends DiagramPoint {
  id: string;
  angle?: number;
  dash?: number[];
  marker?: LoopSite & {radius?: number; label?: OffsetLabel};
  callout?: LoopSite & {label?: OffsetLabel};
  velocity?: LoopMotion;
  rotation?: LoopRotation;
  squares?: (LoopSite & {size: number; angle?: number})[];
  dimensions?: LoopMeasure[];
}
export interface InductionLoopMark extends DiagramPoint {
  type: "inductionLoop";
  name?: string;
  shape: ConductorShape;
  /** Multiple positions of one conductor. Their size and profile always agree. */
  positions: LoopPose[];
  strokeWidth?: number;
  coreWidth?: number;
  fill?: string;
  fontSize?: number;
  annotations?: DiagramAnnotation[];
}
