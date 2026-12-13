import type {DiagramPoint, DiagramGuide, DiagramAngleGuide, DiagramAnnotation} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";

/** Measurements, leaders and typeset notes independent of any specialised apparatus. */
export interface DrawingGuideMark extends DiagramPoint {
  type: "drawingGuide";
  name?: string;
  guides?: DiagramGuide<DiagramPoint>[];
  angles?: (DiagramAngleGuide<DiagramPoint> & {rays?: boolean})[];
  formula?: OffsetLabel;
  annotations?: DiagramAnnotation[];
  strokeWidth?: number;
  fontSize?: number;
}
