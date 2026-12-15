import type {DiagramAnnotation, DiagramPoint} from "../../graphics/diagram-types.js";
import type plates from "./originals.json";

export type PresenterPose = keyof typeof plates;
/** Origin at the upper left of the original print area. Each published
 * figure is a compound Bézier drawing. Scale is uniform, including the hand. */
export interface ExamPresenterMark extends DiagramPoint {
  type: "examPresenter";
  name?: string;
  pose: PresenterPose;
  height: number;
  facing?: "left" | "right";
  /** Accepted for files saved before portraits were vectorized. */
  detail?: "auto" | "native" | "print";
  /** Ink applies only to the outlines. Zero shading produces line art. */
  ink?: string;
  shading?: number;
  texture?: boolean;
  annotations?: DiagramAnnotation[];
}
export type PortraitLayer = {
  part: string;
  d: string;
  fill: string;
  opacity?: number;
  stops?: number[][];
  vertical?: boolean;
  slope?: number;
  /** Centre and radius in Vega's normalized square covering the path. */
  radial?: number[];
};
