import type {DiagramPoint, DiagramAnnotation} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import type {InkPattern} from "../drawing/pattern-motifs.js";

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
  /** Match the printed texture across both faces instead of offsetting it by fault throw. */
  continuousPattern?: boolean;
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
  /** At the left or right edge an endpoint may exit partway through its bed.
   * Depths are measured from the roof of that first or last bed. */
  startAt?: number;
  endAt?: number;
  throw?: number;
  /** Translate horizontally as well to keep slip parallel to the fault plane. */
  along?: boolean;
  strokeWidth?: number;
  stroke?: string;
  dash?: number[];
  arrows?: boolean;
  label?: OffsetLabel;
  endLabel?: OffsetLabel;
}
export interface IntrusionWidth {
  /** Normalized depth between the two contact heights, from zero to one. */
  at: number;
  center: number;
  width: number;
}
export interface Intrusion {
  id: string;
  first: string;
  last: string;
  sections: IntrusionWidth[];
  smooth?: boolean;
  /** Older intrusions follow the faulted interval and its vertical throw. */
  faulted?: boolean;
  /** Continue the overlying unit down the conduit, with a single continuous fill. */
  joinTop?: boolean;
  fill?: string;
  pattern?: InkPattern;
  stroke?: string;
  strokeWidth?: number;
  label?: OffsetLabel;
}
export interface StrataMark extends DiagramPoint {
  type: "strata";
  name?: string;
  width: number;
  surface?: Horizon;
  beds: Stratum[];
  fragments?: RockFragment[];
  fault?: SectionFault;
  intrusions?: Intrusion[];
  stroke?: string;
  strokeWidth?: number;
  fontSize?: number;
  annotations?: DiagramAnnotation[];
}
