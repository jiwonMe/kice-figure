import type {DiagramAnnotation, DiagramPoint} from "../../graphics/diagram-types.js";
import type {Imprint} from "../../print/imprints/imprint.js";

export interface SpinnerSlice {
  title?: string;
  text?: string;
  weight?: number;
  fill?: string;
  dx?: number;
  dy?: number;
}
/** Centre origin. Angles start at twelve o'clock and increase clockwise.
 * The fixed pointer belongs to the stand and rotates independently. */
export interface ExamSpinnerMark extends DiagramPoint {
  type: "examSpinner";
  name?: string;
  radius: number;
  slices: SpinnerSlice[];
  angle?: number;
  pointer?: number;
  showPointer?: boolean;
  stand?: boolean;
  rim?: number;
  shadow?: number;
  stroke?: string;
  strokeWidth?: number;
  fontSize?: number;
  titleSize?: number;
  leading?: number;
  fit?: boolean;
  imprint?: Imprint;
  annotations?: DiagramAnnotation[];
}
