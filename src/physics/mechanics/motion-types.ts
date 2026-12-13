import type {DiagramPoint, DiagramAnnotation, DiagramGuide} from "../../graphics/diagram-types.js";
import type {OffsetLabel} from "../../graphics/diagram-label.js";

/** Placing a body against a neighbour keeps their edges in contact on resize. */
export type MotionPlacement = number | {body: string; side: "left" | "right" | "top"; offset?: number};
export type MotionAnchor =
  | number
  | DiagramPoint
  | {body: string; edge?: "left" | "right" | "top" | "bottom" | "center" | "baseLeft" | "baseRight"};
export interface MotionArrow {
  /** Positive lengths point right or up. A negative length reverses the side. */
  length: number;
  axis?: "x" | "y";
  /** A force can point towards, rather than away from, the face of the body. */
  inward?: boolean;
  gap?: number;
  offset?: number;
  headSize?: number;
  strokeWidth?: number;
  label?: OffsetLabel;
}
export interface SoundApparatus {
  facing?: "left" | "right" | "both";
  mount?: "stand" | "wheels" | "suspended";
  head?: "horn" | "bulb";
  /** Height of a single mouth and length from its neck to its rim. */
  aperture?: number;
  depth?: number;
  neck?: number;
  /** Horizontal offset of the support and horn from the centre of the base. */
  offset?: number;
  post?: number;
  baseHeight?: number;
  wheel?: number;
  hub?: boolean;
  frequency?: OffsetLabel;
  waves?: {
    count: number;
    pitch: number;
    /** Distance of the nearest arc from the rim. */
    gap?: number;
    /** Half-angle of the sound cone, in degrees. */
    spread?: number;
    radius?: number;
    stroke?: string;
    strokeWidth?: number;
  };
}
export interface MotionBody {
  id: string;
  at: MotionPlacement;
  width?: number;
  height?: number;
  /** Raise the bottom above the track, e.g. for parallel lanes. */
  lift?: number;
  shape?: "block" | "ball" | "tray" | "trolley" | "cart" | "car" | "cube" | "stone" | "speaker" | "soundMeter";
  sound?: SoundApparatus;
  fill?: string;
  strokeWidth?: number;
  dash?: number[];
  corner?: number;
  /** Shape of the two raised ends of a sled. */
  rim?: number;
  floor?: number;
  leftEnd?: boolean;
  rightEnd?: boolean;
  label?: OffsetLabel;
  title?: OffsetLabel;
  arrow?: MotionArrow;
}
export interface MotionWall {
  side: "left" | "right";
  height: number;
  width: number;
  fill?: string;
  shadow?: boolean;
  label?: OffsetLabel;
}
export interface MotionInterval {
  from: number;
  to: number;
  thickness: number;
  fill?: string;
  label?: OffsetLabel;
}
export interface MotionTick {
  at: number;
  kind?: "tick" | "dot" | "gate" | "none";
  size?: number;
  label?: OffsetLabel;
}
export interface MotionSpring {
  from: MotionAnchor;
  to: MotionAnchor;
  radius: number;
  coils?: number;
  strokeWidth?: number;
  /** Show a hand holding the compressed spring before release. */
  held?: boolean;
}
export interface MotionTrackMark extends DiagramPoint {
  type: "motionTrack";
  name?: string;
  /** The origin is the left end of the horizontal surface. */
  length: number;
  size?: number;
  fontSize?: number;
  strokeWidth?: number;
  axis?: {headSize?: number; label?: OffsetLabel};
  surface?: OffsetLabel;
  caption?: OffsetLabel;
  road?: {
    height: number;
    skew?: number;
    fill?: string;
    dash?: number[];
    centerColor?: string;
    centerWidth?: number;
    laneGuides?: boolean;
  };
  turnRadius?: number;
  bodies: MotionBody[];
  walls?: MotionWall[];
  intervals?: MotionInterval[];
  ticks?: MotionTick[];
  springs?: MotionSpring[];
  guides?: DiagramGuide<MotionAnchor>[];
  annotations?: DiagramAnnotation[];
}
