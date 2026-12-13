import type {DiagramPoint, DiagramAnnotation} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";

/** Coefficients in the three projected cell vectors. The front face has w = 0. */
export type CellPoint = [number, number, number];
export type CellFamily = "corners" | "edges" | "faces" | "body" | "fcc" | "bcc" | "octahedral";
export type BallTone = "light" | "silver" | "dark" | "charcoal" | "black" | "white" | "gray";
export interface CrystalSite {
  /** Named symmetry orbit or individually edited fractional coordinates. */
  at: CellFamily | CellPoint[];
  radius: number;
  tone?: BallTone;
  strokeWidth?: number;
  molecule?: "linear" | "pair";
  outerRadius?: number;
  outerTone?: BallTone;
  /** Draw both ends behind the centre if the molecular axis lies in the screen plane. */
  planar?: boolean;
  /** Screen displacement from the centre to the outer atom. */
  vector?: DiagramPoint;
  /** Sparse per-site overrides in the same order as the fractional positions. */
  vectors?: (DiagramPoint | null)[];
}
export interface CrystalSection {
  /** Two points form a line. Three or more bound a plane. */
  points: CellPoint[];
  fill?: string;
  strokeWidth?: number;
  dash?: number[];
  /** Disk sectors on a parallelogram, measured in fractions of the face. */
  disks?: {
    at: "corners" | "cornersAndCenter" | "midpoints" | "cornersAndMidpoints" | "cornersAndHorizontal";
    radius: number;
    centerRadius?: number;
    fill?: string;
  };
}
export interface CellDimension {
  from: CellPoint;
  to: CellPoint;
  offset: number;
  extension?: number;
  gap?: number;
  strokeWidth?: number;
  headSize?: number;
  label?: OffsetLabel;
}
export interface CrystalCellMark extends DiagramPoint {
  type: "crystalCell";
  name?: string;
  /** Vectors from the front origin. Typically right, down, and away. */
  a: DiagramPoint;
  b: DiagramPoint;
  c: DiagramPoint;
  frame?: "cell" | "face" | "none";
  hidden?: "dashed" | "solid" | "omit";
  hiddenWidth?: number;
  dash?: number[];
  grid?: boolean;
  sites?: CrystalSite[];
  sections?: CrystalSection[];
  dimensions?: CellDimension[];
  labels?: (OffsetLabel & {at: CellPoint})[];
  strokeWidth?: number;
  fontSize?: number;
  annotations?: DiagramAnnotation[];
}
