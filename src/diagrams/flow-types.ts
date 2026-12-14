import type {DiagramPoint, DiagramAnnotation} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";

export type FlowShape = "box" | "pill" | "ellipse" | "diamond" | "text" | "document" | "sperm";
export type FlowSide = "left" | "right" | "top" | "bottom";
export type FlowRoute =
  | "straight"
  | "pair"
  | "xFirst"
  | "yFirst"
  | "viaX"
  | "viaY"
  | "stepX"
  | "stepY"
  | "arc"
  | "wave"
  | "clockwise"
  | "counterclockwise";
export interface FlowRing extends DiagramPoint {
  radius: number;
  rotation?: number;
}
export interface FlowNode extends DiagramPoint {
  id: string;
  shape?: FlowShape;
  width: number;
  height: number;
  /** Local coordinates are relative to this container's centre. */
  parent?: string;
  /** For a ring member x and y are offsets from this point on the circle. */
  angle?: number;
  corner?: number;
  /** Amplitude as a fraction of the full document height. */
  waveDepth?: number;
  /** Relative tip of the tail, measured from the cell centre. */
  tail?: DiagramPoint;
  fill?: string;
  dash?: number[];
  strokeWidth?: number;
  label?: OffsetLabel;
  caption?: OffsetLabel;
}
export interface FlowCaption extends OffsetLabel {
  /** Fraction of visible length or of one leg, measured from the source. */
  at?: number;
  segment?: "first" | "last";
}
/** A secondary arrow rooted on a moving link. The free end is a relative vector. */
export interface FlowBranch {
  at: number;
  target?: string;
  dx?: number;
  dy?: number;
  bend?: number;
  gap?: number;
  direction?: "in" | "out" | "none";
  headSize?: number;
  strokeWidth?: number;
  label?: FlowCaption;
}
export interface FlowLink {
  id: string;
  from: string;
  to: string;
  /** Without a pinned side the route is clipped to the actual outline. */
  exit?: FlowSide;
  entry?: FlowSide;
  exitOffset?: number;
  entryOffset?: number;
  route?: FlowRoute;
  cycles?: number;
  /** Two parallel arrows in opposite directions. The optional dashed frame moves with them. */
  separation?: number;
  /** Keep the first and second captions on the outside of their respective arrows. */
  pairLabels?: boolean;
  /** Signed offset of both arrows normal to their common direction. */
  pairOffset?: number;
  labelGap?: number;
  swap?: boolean;
  frame?: {margin: number; padding: number; strokeWidth?: number; dash?: number[]};
  /** Radius of a parallel track as a multiple of the common radius. */
  radiusScale?: number;
  /** Offset across the first bend for a four-leg elbow. */
  secondBend?: number;
  /** Crop each elbow to a circular arc, limited by adjacent lengths. */
  rounding?: number;
  /** Offset from the centre for a dogleg, signed sagitta for an arc. */
  bend?: number;
  startGap?: number;
  endGap?: number;
  arrow?: "end" | "start" | "both" | "none";
  /** An interior arrow is useful for a direction marker on a cycle. */
  headAt?: number;
  headSize?: number;
  headWidth?: number;
  headShape?: "notched" | "triangle";
  strokeWidth?: number;
  dash?: number[];
  label?: FlowCaption;
  caption?: FlowCaption;
  branches?: FlowBranch[];
}
export interface FlowDiagramMark extends DiagramPoint {
  type: "flowDiagram";
  name?: string;
  ring?: FlowRing;
  nodes: FlowNode[];
  links?: FlowLink[];
  fontSize?: number;
  strokeWidth?: number;
  headSize?: number;
  annotations?: DiagramAnnotation[];
}
