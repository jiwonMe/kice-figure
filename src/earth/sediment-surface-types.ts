import type {DiagramPoint, DiagramAnnotation} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";

export const surfaceKinds = ["dish", "cracks", "ripples"] as const;
export type SurfaceKind = (typeof surfaceKinds)[number];

/** A desiccation sample shown in projection or as a shaded surface.
 * The appearance is generated only from dimensions and material controls. */
export interface SedimentSurfaceMark extends DiagramPoint {
  type: "sedimentSurface";
  name?: string;
  width: number;
  height: number;
  kind: SurfaceKind;
  spacing?: number;
  angle?: number;
  phase?: number;
  seed?: number;
  jitter?: number;
  size?: number;
  /** Fraction of the total height occupied by the top ellipse. */
  opening?: number;
  fillLevel?: number;
  rim?: number;
  /** Cell centres normalized to the square enclosing the sample. */
  sites?: DiagramPoint[];
  /** The second projection shares the material and cell coordinates. */
  profile?: {gap?: number; height?: number; opening?: number; angle?: number};
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  fontSize?: number;
  /** Relief-specific lighting controls. */
  relief?: number;
  azimuth?: number;
  grain?: number;
  tone?: number;
  caption?: OffsetLabel;
  annotations?: DiagramAnnotation[];
}
