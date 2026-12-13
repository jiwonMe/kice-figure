import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";

/** Each sample is a position in units of the local radii and an optional dot size multiplier. */
export type CloudSample = [number, number] | [number, number, number];
export interface CloudLayer extends DiagramPoint {
  rx: number;
  ry: number;
  angle?: number;
  profile?: "normal" | "central" | "uniform" | "pair" | "ring";
  /** Standard deviation in units of the radii. */
  spread?: number;
  count?: number;
  seed?: number;
  /** Measured points take precedence over the generator. */
  samples?: CloudSample[];
  dot?: number;
  fill?: string;
  label?: OffsetLabel;
}
export interface CloudAxis {
  angle: number;
  length: number;
  back?: number;
  headSize?: number;
  strokeWidth?: number;
  label?: OffsetLabel;
}
export interface PointCloudMark extends DiagramPoint {
  type: "pointCloud";
  name?: string;
  layers: CloudLayer[];
  axes?: CloudAxis[];
  dot?: number;
  caption?: OffsetLabel;
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}
