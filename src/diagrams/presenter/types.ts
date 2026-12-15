import type {DiagramAnnotation, DiagramPoint} from "../../graphics/diagram-types.js";
import type plates from "./originals.json";

export type PresenterPose = keyof typeof plates;
/** Origin at the upper left of the original print area. Each published
 * figure is a single cut-out. Scaling is uniform, including the hand. */
export interface ExamPresenterMark extends DiagramPoint {
  type: "examPresenter";
  name?: string;
  pose: PresenterPose;
  height: number;
  facing?: "left" | "right";
  detail?: "auto" | "native" | "print";
  annotations?: DiagramAnnotation[];
}
