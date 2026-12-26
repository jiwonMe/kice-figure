import { t } from "../../i18n/index.js";
import type {DiagramAnnotation, DiagramPoint} from "../../graphics/diagram-types.js";

export const sectionKinds = ["square", "equilateral", "semicircle"] as const;
export type SectionKind = (typeof sectionKinds)[number];
export const sectionLabels = ["formulaLabel", "startLabel", "endLabel", "originLabel", "xLabel", "yLabel"] as const;
export type SectionLabel = (typeof sectionLabels)[number];
export type Offset = {dx?: number; dy?: number};
export const labelNames: Record<SectionLabel, string> = {
  formulaLabel: t("함수식"),
  startLabel: t("구간 시작"),
  endLabel: t("구간 끝"),
  originLabel: t("원점"),
  xLabel: t("가로축"),
  yLabel: t("세로축"),
};

/** x,y locate the projected origin. All abscissae are in function units.
 * slice is the relative position between start and end. Projection lengths
 * and label offsets use drawing units. Positive axis angles slope down on X
 * and up on Y as in the printed oblique views. */
export interface SectionSolidMark extends DiagramPoint, Partial<Record<SectionLabel, string>> {
  type: "sectionSolid";
  name?: string;
  section: SectionKind;
  expression: string;
  k?: number;
  start: number;
  end: number;
  slice?: number;
  xScale: number;
  yScale: number;
  zScale: number;
  xAngle: number;
  yAngle: number;
  xMin?: number;
  xMax?: number;
  yMin?: number;
  yMax?: number;
  curveMin?: number;
  curveMax?: number;
  dashedOutside?: boolean;
  dashedRear?: boolean;
  showSlice?: boolean;
  showGuides?: boolean;
  showAxes?: boolean;
  startBefore?: number;
  startAfter?: number;
  endBefore?: number;
  endAfter?: number;
  tone?: number;
  sliceTone?: number;
  fontSize?: number;
  strokeWidth?: number;
  offsets?: Partial<Record<SectionLabel, Offset>>;
  annotations?: DiagramAnnotation[];
}
export type Solid = SectionSolidMark;
