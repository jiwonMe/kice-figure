import type {OffsetLabel} from "../graphics/diagram-label.js";

// Extra units can sit on a laboratory bench, just like a cart or a microphone.
export type RigKind =
  | "metalSphere"
  | "chargingRod"
  | "scale"
  | "stand"
  | "springScale"
  | "ceiling"
  | "floor"
  | "pulley"
  | "load"
  | "magnet"
  | "cylinder"
  | "solenoid";
export type Hanger = "hook" | "leftRope" | "rightRope";

export interface Suspension {
  /** When a support is present, offsets now measure from its hook to the top of this item. */
  at: Hanger;
  /** Horizontal displacement of the tie on the suspended object. */
  offset?: number;
  kind?: "cord" | "spring" | "none";
  coils?: number;
  radius?: number;
  corners?: "top" | "bottom" | "both";
  cornerSize?: number;
  label?: OffsetLabel;
  strokeWidth?: number;
}

export interface ScaleOptions {
  style?: "digital" | "pan" | "column";
  reading?: OffsetLabel;
  buttons?: number;
  /** Place a pair of controls vertically next to a wide display. */
  stacked?: boolean;
  segments?: boolean;
  plateHeight?: number;
  /** Size of the plate and the readout as fractions of the body width. */
  plate?: number;
  screen?: number;
  /** Centre of the elevated display, relative to the platform centre at ground level. */
  columnX?: number;
  columnHeight?: number;
}

export interface SurfaceCharge {
  sign: "positive" | "negative";
  /** Include the rounded end in the distribution on a rod. */
  tip?: boolean;
  count: number;
  size?: number;
  spacing?: number;
  strokeWidth?: number;
  /** On a sphere, position the first sign and distribute the rest along this signed arc. */
  start?: number;
  sweep?: number;
}
export interface RigOptions {
  /** The sphere diameter is the width. Any extra height forms the insulating pedestal. */
  pedestal?: {foot?: number; stem?: number; collar?: number};
  charge?: SurfaceCharge;
  /** Leave the blunt end of a rod open at the edge of the illustration. */
  openBack?: boolean;
  hang?: Suspension;
  /** Corner radius of a flat block. */
  corner?: number;
  scale?: ScaleOptions;
  /** Projected winding, with straight leads measured down from the central axis. */
  coil?: {turns?: number; depth?: number; startLead?: number; endLead?: number; reverse?: boolean; vertical?: boolean};
  /** A stand is located at the middle of its foot. Width is the length of the horizontal arm. */
  stand?: {
    reach?: number;
    overhang?: number;
    altitude?: number;
    foot?: number;
    round?: boolean;
  };
  gauge?: {
    /** Distance between the case and the lower cap. */
    extension?: number;
    ticks?: number;
    /** If given, label the zero, middle and end tick. */
    max?: number;
    fontSize?: number;
  };
  /** Couple one load on each side of a fixed pulley. */
  coupled?: boolean;
  spokes?: boolean;
  /** A cylinder is described by the centres of its two ends. */
  cylinder?: {
    horizontal?: boolean;
    arc?: number;
    first?: string;
    last?: string;
    face?: "first" | "last" | "both";
    hidden?: boolean;
    shaded?: boolean;
  };
  /** First means left on a horizontal bar and top on a vertical bar. */
  magnet?: {
    first?: "N" | "S";
    horizontal?: boolean;
    split?: number;
    symbols?: boolean;
    fontSize?: number;
    relief?: boolean;
  };
}
