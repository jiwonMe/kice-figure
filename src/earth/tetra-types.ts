import type {DiagramPoint, DiagramAnnotation} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import type {BallTone} from "../chemistry/crystal-types.js";

export interface TetraUnit {
  row: number;
  chain: number;
}
export interface OxygenShift extends DiagramPoint {
  /** Integer address on the half-step grid, common to all incident units. */
  u: number;
  v: number;
}
/** A top view with three basal oxygens per tetrahedron. The apical oxygen
 * projects over the central atom. Adjacent tetrahedra share a single vertex. */
export interface TetrahedralNetMark extends DiagramPoint {
  type: "tetrahedralNet";
  name?: string;
  rows: number;
  chains: number;
  /** Projected distance from an undistorted centre to its tip. */
  radius: number;
  aspect?: number;
  rotation?: number;
  inward?: boolean;
  /** Omit the two outside units at both ends of a sheet. */
  trim?: boolean;
  style?: "spheres" | "faces" | "rods";
  oxygenRadius?: number;
  centerRadius?: number;
  dotRadius?: number;
  oxygenTone?: BallTone;
  centerTone?: BallTone;
  alternateTone?: BallTone;
  faceFill?: string;
  alternateFill?: string;
  strokeWidth?: number;
  rodWidth?: number;
  shifts?: OxygenShift[];
  omitted?: TetraUnit[];
  caption?: OffsetLabel;
  fontSize?: number;
  annotations?: DiagramAnnotation[];
}
