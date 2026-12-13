import type {DiagramAnnotation, DiagramPoint} from "../../graphics/diagram-types.js";
import type {OffsetLabel} from "../../graphics/diagram-label.js";

export interface BobPosition {
  id: string;
  /** Deflection in degrees from the downward vertical. Positive angles point right. */
  angle: number;
  ghost?: boolean;
  dash?: number[];
  ropeDash?: number[];
  strokeWidth?: number;
  ropeWidth?: number;
  radius?: number;
  fill?: string;
  shaded?: boolean;
  dot?: number;
  label?: OffsetLabel;
  caption?: OffsetLabel;
  /** Angle relative to the hanging vertical. */
  angleMark?: {radius: number; label?: OffsetLabel; strokeWidth?: number};
  /** A parallel dimension line with a signed midpoint offset. */
  measure?: {bend: number; dash?: number[]; strokeWidth?: number; label?: OffsetLabel};
}
export interface PendulumHeight {
  from: string;
  /** Another position id, or a y coordinate relative to the pivot. */
  to: string | number;
  x: number;
  label?: OffsetLabel;
  extension?: number;
  dash?: number[];
  outside?: number;
  strokeWidth?: number;
  headSize?: number;
}
export interface PendulumMark extends DiagramPoint {
  type: "pendulum";
  name?: string;
  length: number;
  radius: number;
  positions: BobPosition[];
  /** Trace the circular trajectory, optionally with an arrow in the order of the two positions. */
  arc?: {
    from: string;
    to: string;
    offset?: number;
    arrow?: boolean;
    trimStart?: number;
    trimEnd?: number;
    dash?: number[];
    headSize?: number;
    strokeWidth?: number;
  };
  vertical?: {length?: number; square?: number; dash?: number[]; strokeWidth?: number};
  heights?: PendulumHeight[];
  strokeWidth?: number;
  fontSize?: number;
  annotations?: DiagramAnnotation[];
}
