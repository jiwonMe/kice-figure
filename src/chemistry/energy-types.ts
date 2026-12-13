import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";

import type {OffsetLabel} from "../graphics/diagram-label.js";
export type EnergyLabel = OffsetLabel;
export interface EnergyLevel {
  id: string;
  /** Distance from the top of the axis. Radial diagrams use radius = height - y. */
  y: number;
  /** If present, the right-hand label defaults to n = this number. */
  n?: number;
  energy?: EnergyLabel;
  state?: EnergyLabel;
  start?: number;
  end?: number;
  pattern?: "solid" | "dash" | "hidden";
  dash?: number[];
  strokeWidth?: number;
  stroke?: string;
  /** An offset lead-in for connecting closely spaced lines to an orbital diagram. */
  step?: DiagramPoint;
  electron?: {angle: number; radius?: number; clockwise?: boolean};
}
export interface Photon {
  /** Fraction along the transition and distance between the transition and the photon. */
  at?: number;
  incoming?: boolean;
  gap?: number;
  angle?: number;
  length?: number;
  amplitude?: number;
  cycles?: number;
  label?: EnergyLabel;
}
export interface EnergyCarrier {
  band: string;
  index: number;
}
export interface EnergyTransition {
  id: string;
  from: string;
  to: string;
  fromCarrier?: EnergyCarrier;
  toCarrier?: EnergyCarrier;
  /** Horizontal position in a level diagram, polar angle on a radial diagram. */
  x?: number;
  angle?: number;
  label?: EnergyLabel;
  endLabel?: EnergyLabel;
  double?: boolean;
  strokeWidth?: number;
  headSize?: number;
  photon?: Photon;
}
export interface EnergyBand {
  id: string;
  level: string;
  side: "above" | "below";
  x: number;
  width: number;
  height: number;
  fill?: string;
  /** Occupied fraction, measured up from the bottom of the band. */
  occupied?: number;
  /** Carrier positions measured from the left edge, from 0 to 1. */
  carriers?: number[];
  radius?: number;
  label?: EnergyLabel;
}
export interface EnergyBreak extends DiagramPoint {
  width: number;
  cycles?: number;
  amplitude?: number;
  gap?: number;
}
export interface EnergyLevelsMark extends DiagramPoint {
  type: "energyLevels";
  name?: string;
  width: number;
  height: number;
  fontSize?: number;
  strokeWidth?: number;
  axisWidth?: number;
  axis?: boolean;
  title?: EnergyLabel;
  rightTitle?: EnergyLabel;
  radial?: {start?: number; sweep?: number; nucleusRadius?: number; caption?: EnergyLabel};
  levels: EnergyLevel[];
  transitions?: EnergyTransition[];
  bands?: EnergyBand[];
  breaks?: EnergyBreak[];
  annotations?: DiagramAnnotation[];
}
