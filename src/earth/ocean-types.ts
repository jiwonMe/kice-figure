import type {CurveKnot} from "../graphics/cubic.js";
import type {DiagramPoint, DiagramGuide, DiagramAnnotation} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";

export interface OceanParticle {
  id: string;
  /** Position in wavelengths, relative to the crest at phase zero. */
  phase: number;
  rx: number;
  ry?: number;
  dot?: number;
  depth?: number;
  label?: OffsetLabel;
  trackLabel?: OffsetLabel;
  arrow?: {angle: number; sweep: number; gap?: number; headSize?: number};
}
export interface OceanStation {
  id: string;
  at: number;
  tree?: {height: number; width?: number};
  on?: "mean" | "surface" | "bed";
  label?: OffsetLabel;
  dot?: number;
  depth?: {label?: OffsetLabel; headSize?: number; gap?: number; dash?: number[]};
}
export type OceanAnchor =
  | DiagramPoint
  | string
  | {at: number; on: "surface" | "mean" | "bed" | "bottom" | "crest" | "trough"; dy?: number; dx?: number};
export interface OceanWaveMark extends DiagramPoint {
  type: "oceanWave";
  name?: string;
  /** Origin is the left edge at mean sea level. Distances below it are positive. */
  width: number;
  depth: number;
  wavelength: number;
  amplitude: number;
  crest: number;
  /** Horizontal displacement of a trochoidal surface relative to a sinusoid. */
  drift?: number;
  /** Relative weight of the third harmonic, with peak height held constant. */
  harmonic?: number;
  /** End the wave train here and continue at mean sea level. */
  stop?: number;
  /** A free profile for breaking or nonperiodic waves. */
  profile?: CurveKnot[];
  bottom?: CurveKnot[];
  water?: string;
  waterEnd?: string;
  land?: string;
  landEnd?: string;
  frame?: "sides" | "full";
  sky?: number;
  strokeWidth?: number;
  fontSize?: number;
  surfaceWidth?: number;
  mean?: {dash?: number[]; solidFrom?: number; strokeWidth?: number};
  travel?: DiagramPoint & {length: number; headSize?: number; shade?: boolean; label?: OffsetLabel};
  particles?: OceanParticle[];
  stations?: OceanStation[];
  guides?: DiagramGuide<OceanAnchor>[];
  annotations?: DiagramAnnotation[];
}
