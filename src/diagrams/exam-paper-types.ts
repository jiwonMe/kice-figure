import type {DiagramAnnotation} from "../graphics/diagram-types.js";
export type Binding = "plain" | "clip" | "wire" | "ring" | "fold" | "board";
export type PaperEdge = "top" | "left" | "bottom" | "right";
/** Top-left of the front page. Any other layers on the page stay editable. */
export interface ExamPaperMark {
  type: "examPaper";
  annotations?: DiagramAnnotation[];
  name?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  binding?: Binding;
  /** Classroom displays use the same adjustable frame and printable face as a board. */
  boardStyle?: "frame" | "monitor" | "panel" | "screen" | "whiteboard";
  screenPull?: "loop" | "bar" | "ring";
  /** Diameter of the upper roller, in page units. */
  roller?: number;
  edge?: PaperEdge;
  /** Fraction along the edge, measured from the left or the top. */
  at?: number;
  size?: number;
  rings?: number;
  /** Equal clearance before the first and after the last ring, in page units. */
  ringInset?: number;
  pages?: number;
  offset?: number;
  corner?: number;
  ruling?: "lines" | "grid" | "none";
  pitch?: number;
  margin?: number;
  title?: string;
  titleAt?: number;
  /** Set to move the title from the top rule into a shaded header row. */
  header?: {height?: number; fill?: string};
  fontSize?: number;
  strokeWidth?: number;
  stroke?: string;
  fill?: string;
  pageFill?: string;
  ruleColor?: string;
}
