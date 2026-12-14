import type {DiagramPoint, DiagramAnnotation} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import type {InkPattern} from "../drawing/pattern-motifs.js";

export const structures = ["graded", "cross", "ripples", "cracks", "lamination", "plain"] as const;
export type SedimentKind = (typeof structures)[number];
export interface SedimentBed {
  id: string;
  kind: SedimentKind;
  height: number;
  /** Repeated crests, cracks, clast centres or the tops of foreset laminae. */
  spacing?: number;
  offset?: number;
  /** Horizontal progression of ripples per unit of receding edge. */
  sideRate?: number;
  /** Irregular starts of foresets or buried crack mouths, in local units. */
  starts?: number[];
  /** Signed horizontal distance to the toe of a foreset. */
  run?: number;
  curvature?: number;
  /** Ripple amplitude or depth of a wedge-shaped crack. */
  relief?: number;
  /** First crest or the mouth of a crack, relative to bed thickness. */
  level?: number;
  rowGap?: number;
  rows?: number;
  /** Diameter of a coarse clast or width of a crack. */
  size?: number;
  jitter?: number;
  seed?: number;
  fill?: string;
  sideFill?: string;
  featureFill?: string;
  pattern?: InkPattern;
  stroke?: string;
  strokeWidth?: number;
  label?: OffsetLabel;
}
export interface SedimentBlockMark extends DiagramPoint {
  type: "sedimentBlock";
  name?: string;
  width: number;
  /** Projection of the receding edge is (depth, -rise). Omit for a flat section. */
  depth?: number;
  rise?: number;
  /** Inset of the left rear corner as a fraction of the front width. */
  taper?: number;
  topFill?: string;
  surfacePattern?: boolean;
  beds: SedimentBed[];
  stroke?: string;
  strokeWidth?: number;
  fontSize?: number;
  caption?: OffsetLabel;
  annotations?: DiagramAnnotation[];
}
