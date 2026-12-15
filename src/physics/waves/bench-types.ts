import type {FringeStrip} from "./fringe-types.js";
import type {DiagramAnnotation, DiagramGuide, DiagramPoint} from "../../graphics/diagram-types.js";
import type {OffsetLabel} from "../../graphics/diagram-label.js";

export type BenchKind =
  | "lens"
  | "object"
  | "image"
  | "point"
  | "eye"
  | "lamp"
  | "screen"
  | "target"
  | "magnifier"
  | "laser"
  | "slit"
  | "illumination"
  | "sensor";
export interface BenchPart {
  id: string;
  kind: BenchKind;
  /** Position along the optical axis, measured from the left. */
  at: number;
  /** Signed for object and image arrows. Positive is upright. */
  height?: number;
  width?: number;
  offset?: number;
  strokeWidth?: number;
  fill?: string;
  dash?: number[];
  label?: OffsetLabel;
  axisLabel?: OffsetLabel;
  /** Mark the foot or a point on the axis. */
  dot?: number;
  tick?: number;
  centerLine?: "above" | "below" | "both";
  profile?: "convex" | "concave";
  headWidth?: number;
  headLength?: number;
  carriage?: number;
  /** Separation is centre-to-centre. A single slit has no separation. */
  aperture?: number;
  separation?: number;
  count?: number;
  free?: boolean;
  slant?: number;
  pattern?: FringeStrip;
  patternGap?: number;
}
export type BenchAnchor =
  | number
  | string
  | DiagramPoint
  | {
      part: string;
      end?: "top" | "bottom" | "tip" | "base" | "upperSlit" | "lowerSlit";
      dx?: number;
      dy?: number;
    };
export interface BenchRail {
  /** Top of rail relative to the axis, and signed projection of its depth. */
  top: number;
  depth: number;
  skew: number;
  thickness: number;
  spacing?: number;
  openEnd?: boolean;
  plain?: boolean;
  fill?: string;
  faceFill?: string;
}
export interface ThinLens {
  lens: string;
  object: string;
  focalLength: number;
  imageLabel?: OffsetLabel;
  showImage?: boolean;
  showRays?: boolean;
  showFoci?: boolean;
}
export interface OpticalBenchMark extends DiagramPoint {
  type: "opticalBench";
  name?: string;
  fontSize?: number;
  strokeWidth?: number;
  length: number;
  axis?: {hidden?: boolean; head?: number; label?: OffsetLabel};
  rail?: BenchRail;
  parts: BenchPart[];
  guides?: DiagramGuide<BenchAnchor>[];
  construction?: ThinLens;
  annotations?: DiagramAnnotation[];
}
