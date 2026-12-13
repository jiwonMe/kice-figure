import type {DiagramAnnotation, DiagramGuide, DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";

export type TubeSide = "left" | "right";
export interface TubeLink {
  flask: string;
  /** Signed offset from the centre of the neck, in drawing units. */
  offset?: number;
  bend?: number;
  valve?: "clamp" | "tap" | "branch";
  /** Relative position on the horizontal portion. */
  at?: number;
  closed?: boolean;
  label?: OffsetLabel;
}
export interface TubeArm {
  /** Both heights are measured upwards from the start of the bend. */
  height: number;
  level: number;
  end?: "open" | "flat" | "cap" | "rim";
  surface?: "flat" | "ellipse" | "white";
  ticks?: number;
  tickStep?: number;
  link?: TubeLink;
  label?: OffsetLabel;
}

export interface UTube extends DiagramPoint {
  id: string;
  /** x, y is midway between the two starts of the bend. */
  span: number;
  bore: number;
  drop?: number;
  left: TubeArm;
  right: TubeArm;
  fill?: string;
  shaded?: boolean;
  membrane?: number;
  /** Equal bores. Preserve the sum of the two heights when editing one arm. */
  coupled?: boolean;
  label?: OffsetLabel;
  strokeWidth?: number;
}

export interface PressureFlask extends DiagramPoint {
  id: string;
  /** Coordinates refer to the centre of the bulb or the middle of the conical body. */
  kind: "bulb" | "round" | "cone";
  width: number;
  height?: number;
  neck?: number;
  neckWidth?: number;
  fill?: string;
  /** Liquid depth as a fraction of the body height. */
  level?: number;
  shade?: boolean;
  gas?: OffsetLabel;
  liquid?: OffsetLabel;
  funnel?: {height: number; width: number; label?: OffsetLabel; closed?: boolean};
  particles?: number;
  strokeWidth?: number;
}

export interface FlaskBridge {
  id: string;
  from: string;
  to: string;
  width: number;
  at?: number;
  closed?: boolean;
  label?: OffsetLabel;
}

export type TubePin = TubeSide | "leftEnd" | "rightEnd" | "leftBend" | "rightBend" | "bottom" | "middle";
export type TubeAnchor = string | DiagramPoint | {tube: string; at: TubePin; dx?: number; dy?: number};
export interface ManometerMark extends DiagramPoint {
  type: "manometer";
  name?: string;
  tubes: UTube[];
  flasks?: PressureFlask[];
  bridges?: FlaskBridge[];
  guides?: DiagramGuide<TubeAnchor>[];
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}
