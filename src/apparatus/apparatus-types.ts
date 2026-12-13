import type {DiagramAngleGuide, DiagramAnnotation, DiagramGuide, DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import type {CurveKnot} from "../graphics/cubic.js";

import type {RigKind, RigOptions, Hanger} from "./rig-types.js";
export type {RigKind, RigOptions, Hanger, Suspension, ScaleOptions} from "./rig-types.js";

export type ApparatusKind =
  | RigKind
  | "bench"
  | "cart"
  | "speaker"
  | "sensor"
  | "microphone"
  | "meter"
  | "laptop"
  | "rail"
  | "gate"
  | "block";
export type ApparatusPin =
  | Hanger
  | "readout"
  | "leadA"
  | "leadB"
  | "target"
  | "center"
  | "seat"
  | "base"
  | "jack"
  | "top"
  | "left"
  | "right";
export type ApparatusAnchor =
  | DiagramPoint
  | string
  | {unit: string; pin?: ApparatusPin; dx?: number; dy?: number}
  | {between: [string, string]; at?: number; dx?: number; dy?: number};
export interface ApparatusUnit extends DiagramPoint, RigOptions {
  id: string;
  kind: ApparatusKind;
  /** Position of the base on a support or in drawing coordinates. With hang, position the top at the hanging offset instead. */
  support?: string;
  /** Draw in front of construction lines (for probes placed at an intersection). */
  foreground?: boolean;
  width: number;
  height: number;
  /** Projected vector from the front edge to the back edge. */
  depth?: DiagramPoint;
  /** A narrower far edge gives the bench or load perspective. */
  backWidth?: number;
  /** Vertical rise from left to right (downwards positive). */
  skew?: number;
  strokeWidth?: number;
  fill?: string;
  label?: OffsetLabel;
  caption?: OffsetLabel;
  /** Table feet extend below the lower front edge. */
  legs?: number;
  /** Cart tyre radius or rotation-invariant radius of a meter pickup. */
  radius?: number;
  angle?: number;
  /** Speaker panel, or display type. */
  face?: "front" | "side";
  grille?: boolean;
  stops?: boolean;
  waves?: {count: number; pitch: number; gap?: number; spread?: number; radius?: number; strokeWidth?: number};
  /** Top of laptop screen relative to its hinge. */
  tilt?: number;
  screenSkew?: number;
  openEnd?: boolean;
  display?: "wave" | "peak" | "empty";
}
export interface ApparatusCable {
  id: string;
  from: ApparatusAnchor;
  to: ApparatusAnchor;
  out?: DiagramPoint;
  in?: DiagramPoint;
  /** Knot j of n stores offsets from j/(n+1) of the chord, counted from one. */
  knots?: CurveKnot[];
  strokeWidth?: number;
  dash?: number[];
}
export interface ApparatusSceneMark extends DiagramPoint {
  type: "apparatusScene";
  name?: string;
  units: ApparatusUnit[];
  cables?: ApparatusCable[];
  guides?: DiagramGuide<ApparatusAnchor>[];
  angles?: DiagramAngleGuide<ApparatusAnchor>[];
  annotations?: DiagramAnnotation[];
  fontSize?: number;
  strokeWidth?: number;
}
