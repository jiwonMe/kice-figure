import type {DiagramPoint, DiagramAnnotation} from "../../graphics/diagram-types.js";

/** An exam's printed clipping. The declared origin is the top-left of the
 * sheet. Omitted fields collapse, leaving the actual article in the frame. */
export interface NewsClipMark extends DiagramPoint {
  type: "newsClip";
  name?: string;
  width: number;
  height?: number;
  masthead?: string;
  headline?: string;
  showHeadline?: boolean;
  showMasthead?: boolean;
  text: string;
  font?: "kice:gothic" | "kice:serif";
  fontSize?: number;
  leading?: number;
  headlineSize?: number;
  mastheadSize?: number;
  headlineLeading?: number;
  paddingX?: number;
  paddingY?: number;
  bandPadding?: number;
  bodyGap?: number;
  blankWidth?: number;
  align?: "left" | "justify";
  wrap?: boolean;
  edge?: "torn" | "wave" | "straight";
  waveDepth?: number;
  waveLength?: number;
  ruleWidth?: number;
  strokeWidth?: number;
  stroke?: string;
  fill?: string;
  bandFill?: string;
  annotations?: DiagramAnnotation[];
}
