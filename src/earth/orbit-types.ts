import type {DiagramAnnotation, DiagramPoint, DiagramGuide, DiagramAngleGuide} from "../graphics/diagram-types.js";

/** Angles are in degrees counterclockwise from the local positive x-axis.
 * On ellipses this is the parametric angle, not the angle at a focus. */
export type OrbitAngle = number | "center" | "focus-" | "focus+";
export type OrbitPosition = DiagramPoint | {orbit: string; angle: OrbitAngle};
export type OrbitAnchor = string | OrbitPosition;

export interface Orbit {
  id: string;
  cx?: number;
  cy?: number;
  rx: number;
  /** Omit for a circle whose radii change together. */
  ry?: number;
  rotation?: number;
  strokeWidth?: number;
  dash?: number[];
  clockwise?: boolean;
  arrows?: {angle: number; size?: number; offset?: number; tail?: number; strokeWidth?: number}[];
}
export interface OrbitBody {
  id: string;
  at: OrbitPosition;
  kind?: "point" | "disk" | "sun" | "globe" | "planet" | "cross" | "hidden";
  radius?: number;
  fill?: string;
  strokeWidth?: number;
  /** A tilted planet's axis is measured clockwise from vertical. */
  tilt?: number;
  pole?: "north" | "south";
  behindOrbits?: boolean;
  label?: string;
  dx?: number;
  dy?: number;
  fontSize?: number;
  leader?: boolean;
}
export type OrbitGuide = DiagramGuide<OrbitAnchor>;
export interface OrbitSector {
  label?: string;
  dx?: number;
  dy?: number;
  fontSize?: number;
  orbit: string;
  origin?: OrbitAnchor;
  /** A body ID on the orbit, or a parametric angle. Always swept counterclockwise. */
  from: string | number;
  to: string | number;
  fill?: string;
  strokeWidth?: number;
}
export type OrbitAngleGuide = DiagramAngleGuide<OrbitAnchor>;
export interface OrbitSystemMark extends DiagramPoint {
  type: "orbitSystem";
  name?: string;
  fontSize?: number;
  strokeWidth?: number;
  orbits: Orbit[];
  bodies: OrbitBody[];
  guides?: OrbitGuide[];
  sectors?: OrbitSector[];
  angles?: OrbitAngleGuide[];
  annotations?: DiagramAnnotation[];
}
