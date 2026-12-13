import type {DiagramPoint, DiagramAnnotation} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import type {BallTone} from "./crystal-types.js";

export interface AtomStyle {
  id: string;
  radius: number;
  tone?: BallTone;
  strokeWidth?: number;
  /** A small central dot, e.g. a projection of a tetrahedron. */
  dot?: number;
}
export interface LatticeNode extends DiagramPoint {
  id: string;
  style?: string;
  /** Restrict boundary atoms to alternate layers of a finite sheet. */
  parity?: "odd" | "even";
  label?: OffsetLabel;
}
export interface LatticeBond {
  from: string;
  to: string;
  strokeWidth?: number;
  dash?: number[];
  hollow?: boolean;
}
export interface LatticeLayers extends DiagramPoint {
  count: number;
  /** Extra translation of the second, fourth, ... layers. */
  stagger?: DiagramPoint;
  /** Dashed guides between projected sites aligned along the layer vector. */
  guides?: boolean;
  tolerance?: number;
  dash?: number[];
  strokeWidth?: number;
}
export interface LatticeNetworkMark extends DiagramPoint {
  type: "latticeNetwork";
  name?: string;
  styles: AtomStyle[];
  nodes: LatticeNode[];
  bonds?: LatticeBond[];
  layers?: LatticeLayers;
  scale?: number;
  rotation?: number;
  strokeWidth?: number;
  fontSize?: number;
  caption?: OffsetLabel;
  annotations?: DiagramAnnotation[];
}
