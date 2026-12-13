import type {DiagramAnnotation, DiagramPoint} from "../../graphics/diagram-types.js";
import type {OffsetLabel} from "../../graphics/diagram-label.js";
import type {LoopRotation} from "./induction-types.js";

export type RailTrack =
  | {kind: "linear"; length: number}
  | {kind: "radial"; innerRadius: number; start?: number; sweep: number};

export interface RailProbe {
  /** From the lower rail to the upper one, or from the old gap to the new one. */
  at: number;
  radius?: number;
  label?: OffsetLabel;
}
export interface RailRod {
  id: string;
  /** Fraction of the length or angular sweep of the track. */
  at: number;
  thickness?: number;
  overhang?: number;
  fill?: string;
  strokeWidth?: number;
  label?: OffsetLabel;
  /** Along the exposed rod, from its lower end (inner contact for a pivot) to its tip. */
  labelAt?: number;
  probe?: RailProbe;
  square?: number;
  upperOnly?: boolean;
  velocity?: {
    reverse?: boolean;
    gap?: number;
    length: number;
    headSize?: number;
    strokeWidth?: number;
    label?: OffsetLabel;
  };
  /** Angle subtended by the rod from the start of a radial track. */
  angle?: {radius: number; label?: OffsetLabel};
  /** Arrow about a point along the rod. Start angle is relative to the rod. */
  turn?: LoopRotation & {at?: number};
}
export interface RailCircuitMark extends DiagramPoint {
  type: "railCircuit";
  name?: string;
  track: RailTrack;
  gap: number;
  step?: {at: number; gap: number; square?: number; probe?: RailProbe};
  rods: RailRod[];
  measures?: {at: number; label?: OffsetLabel; headSize?: number; strokeWidth?: number}[];
  /** In linear mode, omit at to follow the step. In radial mode, connects the start terminals. */
  resistor?: {
    length: number;
    at?: number;
    offset?: number;
    turns?: number;
    amplitude?: number;
    strokeWidth?: number;
    label?: OffsetLabel;
  };
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}
