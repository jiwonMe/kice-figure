import type {DiagramPoint, DiagramAnnotation} from "./diagram-types.js";
import type {OffsetLabel} from "./diagram-label.js";
import type {InkPattern} from "./pattern-motifs.js";

/** A shared contact. Interior points are ordered in x; elevations are local
 * page coordinates, increasing down the section. */
export interface Horizon {
  y: number;
  endY?: number;
  points?: DiagramPoint[];
  smooth?: boolean;
  amplitude?: number;
  wavelength?: number;
  phase?: number;
  stroke?: string;
  strokeWidth?: number;
  dash?: number[];
}
export interface Stratum {
  id: string;
  title?: string;
  bottom: Horizon;
  fill?: string;
  pattern?: InkPattern;
  label?: OffsetLabel;
}
/** A clast inherits the exact fill of another bed, including the phase of
 * its texture. Its outline, position and size remain independent. */
export interface RockFragment extends DiagramPoint {
  id: string;
  source: string;
  width: number;
  height: number;
  angle?: number;
  roughness?: number;
  seed?: number;
  strokeWidth?: number;
  stroke?: string;
}
/** Oblique break of a contiguous range of beds. Positive throw lowers the
 * right-hand block. The two end elevations stay attached to bed boundaries. */
export interface SectionFault {
  first: string;
  last: string;
  startX: number;
  endX: number;
  throw?: number;
  strokeWidth?: number;
  stroke?: string;
  dash?: number[];
  arrows?: boolean;
  label?: OffsetLabel;
  endLabel?: OffsetLabel;
}
export interface StrataMark extends DiagramPoint {
  type: "strata";
  name?: string;
  width: number;
  surface?: Horizon;
  beds: Stratum[];
  fragments?: RockFragment[];
  fault?: SectionFault;
  stroke?: string;
  strokeWidth?: number;
  fontSize?: number;
  annotations?: DiagramAnnotation[];
}
