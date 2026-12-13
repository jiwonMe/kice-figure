import type {DiagramPoint, DiagramAnnotation, DiagramGuide} from "../../graphics/diagram-types.js";
import type {OffsetLabel} from "../../graphics/diagram-label.js";

/** A position may be a named point so lenses, media, rays and dimensions share anchors. */
export type RayAnchor = DiagramPoint | string;
export type RayBoundary = {id: string; hidden?: boolean; stroke?: string; dash?: number[]; strokeWidth?: number} & (
  | {kind: "line"; from: RayAnchor; to: RayAnchor}
  | {kind: "arc"; center: RayAnchor; radius: number; start?: number; sweep?: number}
);
export interface RayNormal {
  /** Omit the direction to follow the supporting surface. Positive angles are counterclockwise. */
  angle?: number;
  forward?: number;
  backward?: number;
  dash?: number[];
  strokeWidth?: number;
}
export type RayNode = {
  id: string;
  dot?: number;
  label?: OffsetLabel;
  normal?: RayNormal;
} & (
  | DiagramPoint
  | {
      /** Fraction of a line, or the polar angle in degrees on a circle. */
      on: string;
      at: number;
    }
);
export interface LightRay {
  id: string;
  via: string[];
  /** One arrowhead position per segment, measured from the tail. Zero hides that head. */
  heads?: number[];
  headSize?: number;
  strokeWidth?: number;
  dash?: number[];
  emitter?: {length: number; width: number; fill?: string};
}
export type RayHeading = number | string | {normal: 1 | -1} | {reverse: string};
export type RayGuideAnchor = RayAnchor | {node: string; direction: RayHeading; distance: number};
export interface RayAngle {
  at: string;
  from: RayHeading;
  to: RayHeading;
  radius: number;
  square?: boolean;
  label?: string;
  fontSize?: number;
  dx?: number;
  dy?: number;
  leader?: boolean;
}
export type OpticalMedium = {id: string; fill?: string; strokeWidth?: number; label?: OffsetLabel} & (
  | {polygon: RayAnchor[]}
  | {rim: string; inner?: string; start?: number; sweep?: number}
);
export type RayObject = {id: string; at: RayAnchor} & (
  | {kind: "eye"; size: number; angle?: number}
  | {
      kind: "pencil" | "rod";
      end: RayAnchor;
      image: RayAnchor;
      width: number;
      extension?: number;
      strokeWidth?: number;
      tipLength?: number;
      capLength?: number;
      fill?: string;
      dash?: number[];
    }
);
export interface RayDiagramMark extends DiagramPoint {
  type: "rayDiagram";
  name?: string;
  fontSize?: number;
  strokeWidth?: number;
  nodes: RayNode[];
  boundaries?: RayBoundary[];
  media?: OpticalMedium[];
  objects?: RayObject[];
  rays: LightRay[];
  angles?: RayAngle[];
  guides?: DiagramGuide<RayGuideAnchor>[];
  annotations?: DiagramAnnotation[];
}
