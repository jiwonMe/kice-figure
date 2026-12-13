import type {DiagramAngleGuide, DiagramAnnotation, DiagramGuide, DiagramPoint} from "../../graphics/diagram-types.js";
import type {OffsetLabel} from "../../graphics/diagram-label.js";

export interface WaveMedium {
  id: string;
  polygon: DiagramPoint[];
  fill?: string;
  strokeWidth?: number;
  label?: OffsetLabel;
}
export interface WaveGenerator {
  /** The generator is behind the first plane front, perpendicular to its normal. */
  distance: number;
  length: number;
  thickness: number;
  fill?: string;
  mounts?: boolean;
}
export interface WaveInterface {
  /** Signed distance along the common normal, measured from the frame origin. */
  at: number;
  angle: number;
  fill?: string;
}
export interface WaveRefraction {
  normal: number;
  fill?: string;
  boundaries: WaveInterface[];
}
export interface WaveSource extends DiagramPoint {
  id: string;
  kind: "circular" | "plane";
  wavelength: number;
  count: number;
  /** Distance of the first front in wavelengths. */
  phase?: number;
  first?: "crest" | "trough";
  /** If false, draw only one family of fronts at full-wavelength spacing. */
  alternate?: boolean;
  /** Direction of propagation, CCW degrees in the drawing. */
  angle?: number;
  /** Optional finite span of plane fronts. */
  span?: number;
  medium?: string;
  strokeWidth?: number;
  dash?: number[];
  troughWidth?: number;
  dot?: number;
  label?: OffsetLabel;
  generator?: WaveGenerator;
  refraction?: WaveRefraction;
}
export interface WaveCrossing {
  edge: number;
  step?: number;
  axis?: "incident" | "transmitted" | "normal";
  along?: number;
  across?: number;
}
export interface WaveIndex {
  source: string;
  front: number;
  layer?: number;
}
export type WaveSite =
  | DiagramPoint
  | (WaveIndex & {
      /** The intersection of this front and a medium interface. Fractional step
       * locates a ray between numbered fronts. Offsets are resolved in the moving
       * coordinate system of the incident/transmitted wave or the boundary. */
      crossing?: WaveCrossing;
      /** Polar angle for circular fronts, signed tangential distance for plane fronts. */
      angle?: number;
      along?: number;
      meet?: WaveIndex & {side?: 1 | -1};
    });
export type WaveAnchor = string | WaveSite;
export interface WavePoint {
  id: string;
  at: WaveSite;
  label?: OffsetLabel;
  dot?: number;
}
export interface WavefrontMark extends DiagramPoint {
  type: "wavefronts";
  name?: string;
  width: number;
  height: number;
  fontSize?: number;
  strokeWidth?: number;
  dash?: number[];
  grid?: {
    extend?: boolean;
    columns: number;
    rows: number;
    strokeWidth?: number;
    dash?: number[];
    x?: number;
    y?: number;
    width?: number;
    height?: number;
  };
  media?: WaveMedium[];
  sources: WaveSource[];
  points?: WavePoint[];
  guides?: DiagramGuide<WaveAnchor>[];
  angles?: DiagramAngleGuide<WaveAnchor>[];
  legend?: DiagramPoint & {vertical?: boolean; length?: number; gap?: number; fontSize?: number};
  annotations?: DiagramAnnotation[];
}
