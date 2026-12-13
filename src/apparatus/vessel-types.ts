import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";

export interface Chamber {
  /** Newlines separate lines of type, not compartments. Empty strings are intentional. */
  text: string;
  dx?: number;
  dy?: number;
  fontSize?: number;
  lineHeight?: number;
  /** Show the addition arrow from this label to the liquid below. */
  pour?: boolean;
  /** Separation between outer edges of tab-separated columns. */
  columnWidth?: number;
  fill?: string;
  solid?: "mound" | "bar" | "pellet" | "disk";
  solidWidth?: number;
  solidHeight?: number;
  particles?: number;
}

export interface VesselDivider {
  kind: "piston" | "surface" | "wall";
  /** Measured from the top or left of the vessel, in [0,1]. */
  at: number;
  thickness?: number;
  fill?: string;
  lock?: "start" | "end";
  load?: "weight" | "sand";
  label?: {text: string; dx: number; dy: number; along?: number; fontSize?: number};
}

export interface Vessel extends DiagramPoint {
  id: string;
  shape: "round" | "box" | "tire";
  width: number;
  /** Required for boxes. Round vessels always use width as their diameter. */
  height?: number;
  open?: "top" | "left" | "right";
  axis?: "x" | "y";
  radius?: number;
  /** Horizontal flare at each side of an open beaker. */
  lip?: number;
  wall?: number;
  strokeWidth?: number;
  chambers: Chamber[];
  dividers?: VesselDivider[];
  caption?: string;
  captionGap?: number;
  captionSize?: number;
}

export interface VesselLink {
  from: string;
  to: string;
  kind: "valve" | "arrow" | "bypass";
  /** Transfer axis. Offsets locate the ports along the two boundary edges. */
  axis?: "x" | "y";
  fromAt?: number;
  toAt?: number;
  at?: number;
  gap?: number;
  width?: number;
  strokeWidth?: number;
  label?: string;
  below?: string;
  fontSize?: number;
  flip?: boolean;
  open?: boolean;
  labelGap?: number;
  headSize?: number;
  headWidth?: number;
  /** Additional lines of math and identifiers travel with the transfer arrow. */
  notes?: import("../graphics/diagram-label.js").OffsetLabel[];
}

export interface VesselCallout extends DiagramPoint {
  text: string;
  fontSize?: number;
  targets: {vessel: string; divider?: number; along?: number; x?: number; y?: number}[];
}

export interface VesselSystemMark extends DiagramPoint {
  type: "vesselSystem";
  name?: string;
  strokeWidth?: number;
  fontSize?: number;
  lineHeight?: number;
  vessels: Vessel[];
  links?: VesselLink[];
  callouts?: VesselCallout[];
  annotations?: DiagramAnnotation[];
}
