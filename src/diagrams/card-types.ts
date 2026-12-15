import type {Imprint} from "../print/imprints/imprint.js";
import type {CardAnchor} from "./card-dock.js";
import type {DiagramPoint, DiagramAnnotation} from "../graphics/diagram-types.js";

/** The same style can be attached to a geographic label or a free-standing note. */
export interface CardStyle {
  width: number;
  /** Minimum height. Extra lines grow the frame. */
  height?: number;
  paddingX?: number;
  /** Overrides the right margin for hanging numbers and side markers. */
  paddingRight?: number;
  paddingY?: number;
  leading?: number;
  /** If present, compose the first explicit line as a separate heading. */
  titleSize?: number;
  titleGap?: number;
  titleAlign?: "left" | "center" | "right";
  titleRule?: boolean;
  /** Extra white clearance on each side of a line or elbow connector. */
  leaderHalo?: number;
  font?: "kice:gothic" | "kice:serif";
  wrap?: boolean;
  /** Keep hard breaks and fit wide lines by adjusting spaces before glyph size. */
  fitLines?: boolean;
  align?: "left" | "center" | "right" | "justify";
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  corner?: number;
  /** The leader is attached to the card and follows its size. */
  connector?: "line" | "dashed" | "elbow" | "wedge";
  tailWidth?: number;
  /** Signed displacement of both quadratic handles along the attached side. */
  tailBend?: number;
  attachment?: CardAnchor;
  /** A separate, editable numbered disc near the upper left corner. */
  badge?: string;
  badgeX?: number;
  badgeY?: number;
  badgeRadius?: number;
  badgeFill?: string;
  badgeColor?: string;
  /** Minimum width of an inline [[answer]] box. */
  blankWidth?: number;
}
export interface ExamCardMark extends CardStyle, DiagramPoint {
  type: "examCard";
  imprint?: Imprint;
  name?: string;
  text: string;
  fontSize?: number;
  labelFill?: string;
  /** Relative to the centre. No pointer creates a text-only card. */
  pointer?: DiagramPoint & {radius?: number; strokeWidth?: number};
  annotations?: DiagramAnnotation[];
}
