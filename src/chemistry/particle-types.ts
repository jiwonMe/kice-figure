import type {DiagramAnnotation, DiagramPoint, DiagramGuide} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";

export interface ParticleStyle {
  id: string;
  shape?: "circle" | "square" | "triangle" | "positive" | "negative" | "star" | "point";
  radius: number;
  fill?: string;
  highlight?: string;
  stroke?: string;
  strokeWidth?: number;
  signWidth?: number;
  centerDot?: number;
  orbit?: {radius: number; dot: number; strokeWidth?: number};
}
export interface ParticleFrame extends DiagramPoint {
  id: string;
  shape?: "box" | "ellipse";
  /** Crop the bodies of the particles to this field of view. Labels stay outside. */
  clip?: boolean;
  width: number;
  height: number;
  /** Horizontal offset between the bottom and top edges of a plate. */
  skew?: number;
  fill?: string;
  strokeWidth?: number;
  dash?: number[];
  label?: OffsetLabel;
  caption?: OffsetLabel;
}
export interface ParticleItem extends DiagramPoint {
  id: string;
  species: string;
  /** Positions are local to the frame, or the scene origin if omitted. */
  frame?: string;
  /** Members of one cluster move together in their common frame. */
  cluster?: string;
  radius?: number;
  angle?: number;
  trail?: {length: number; gap?: number; strokeWidth?: number; soft?: boolean};
  label?: OffsetLabel;
}
export type ParticleAnchor = (DiagramPoint & {frame?: string}) | string;
export interface ParticleGuide extends DiagramGuide<ParticleAnchor> {
  /** Trim lines at the visible particle surface. Dimensions always use centres. */
  surface?: boolean;
  /** Draw above opaque particles. Defaults to true for dimensions. */
  foreground?: boolean;
  startGap?: number;
  endGap?: number;
  wave?: {cycles: number; amplitude: number};
  /** Evenly spaced round dots between the live endpoints of a straight guide. */
  dots?: {radius: number; spacing?: number; count?: number; tag?: OffsetLabel};
}
export interface ParticleSceneMark extends DiagramPoint {
  type: "particleScene";
  name?: string;
  fontSize?: number;
  strokeWidth?: number;
  frames?: ParticleFrame[];
  species: ParticleStyle[];
  particles: ParticleItem[];
  guides?: ParticleGuide[];
  annotations?: DiagramAnnotation[];
}
